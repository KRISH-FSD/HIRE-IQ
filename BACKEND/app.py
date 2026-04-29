# app.py — HireIQ ATS Backend API

import sys
import os
# Force UTF-8 output so emoji in print() don't crash on Windows cp1252 terminals
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.stderr.reconfigure(encoding='utf-8', errors='replace')
os.environ['EVENTLET_NO_GREENDNS'] = 'yes'

import eventlet
eventlet.monkey_patch()

from dotenv import load_dotenv
load_dotenv()
##from celery_app import make_celery

# ── Pre-import MediaPipe ────
try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    print("[app.py] ✅ MediaPipe Tasks API pre-imported")
except ImportError:
    print("[app.py] ⚠️ MediaPipe not installed")

from services.facial_analyzer import facial_analyzer

# ── Standard imports ──────────────────────────────────────────────
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
from flask_socketio import emit
from flask_migrate import Migrate
import re
import random
from sqlalchemy import inspect, text

# ── ATS System imports ────────────────────────────────────────────
from ats_system.resume_parser import extract_resume_text
from ats_system.text_utils import clean_text, clean_text_nlp, normalize_skill
from ats_system.ats_logic import (
    extract_skills, extract_skills_by_category,
    extract_jd_keywords, calculate_similarity,
    calculate_category_skill_score, calculate_ats_score,
    analyze_skill_gaps
)
from ats_system.section_parser import (
    detect_sections, extract_education_level,
    extract_certifications, count_projects, calculate_section_score
)
from ats_system.fit_logic import calculate_fit_score
from ats_system.recruiter_logic import (
    detect_role_level, calculate_recruiter_score, evaluate_recruiter_adjustments
)
from ats_system.feedback_engine import generate_feedback, generate_verdict

# ── DB, Auth & Route imports ─────────────────────────────────────
from config import Config
from extensions import db, socketio, limiter, session_analytics_cache
from models import ATSResult, TokenBlocklist
from routes.auth import auth_bp
from routes.mock_interview import mock_bp
from routes.fake_job import fake_job_bp
from routes.roadmap import roadmap_bp
##from routes.training import training_bp

# ══════════════════════════════════════════════════════════════════
#  APP FACTORY
# ══════════════════════════════════════════════════════════════════

# ── Initialize App ──────────────────────────────────────────────
app = Flask(__name__)
app.config.from_object(Config)

# ── CORS ────────────────────────────────────────────────────────
CORS(app, supports_credentials=True, origins=["http://localhost:5173", "http://127.0.0.1:5173"])

@app.errorhandler(Exception)
def handle_exception(e):
    """Global error handler to return JSON even for crashes."""
    # Log the full error to server console for the developer
    print(f"🔥 UNHANDLED ERROR: {str(e)}")
    import traceback
    traceback.print_exc()
    
    # Do not leak internal error strings/paths to the client
    # Return a generic message instead
    response = jsonify({
        "message": "Internal Server Error",
        "error": "A server-side error occurred. Please contact support."
    })
    return response, 500


# ── Initialize extensions ────────────────────────────────────────
db.init_app(app)
migrate = Migrate(app, db)
Bcrypt(app)
jwt = JWTManager(app)
limiter.init_app(app)
socketio.init_app(app, cors_allowed_origins="*", async_mode="eventlet")

# ── Celery (Async Tasks) ──────────────────────────────────────────
# celery = make_celery(app)
# app.extensions['celery'] = celery

# ── JWT Token Blocklist ──────────────────────────────────────────
@jwt.token_in_blocklist_loader
def check_if_token_revoked(jwt_header, jwt_payload: dict) -> bool:
    jti = jwt_payload["jti"]
    token = db.session.query(TokenBlocklist.id).filter_by(jti=jti).scalar()
    return token is not None

# ── Register blueprints ──────────────────────────────────────────
app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(mock_bp, url_prefix="/api/mock")
app.register_blueprint(fake_job_bp)
app.register_blueprint(roadmap_bp, url_prefix="/api/roadmap")
##app.register_blueprint(training_bp, url_prefix="/api/training")


# ── FFMPEG Diagnostic Check ────────────────────────────────────
import shutil
ffmpeg_path = shutil.which("ffmpeg")
if not ffmpeg_path:
    print("\n" + "!" * 60)
    print("  🚨 WARNING: FFMPEG NOT FOUND   ")
    print("!" * 60)
    print("  Voice analysis (Pace, Pitch, Fillers) will NOT work. ")
    print("  Please follow the setup guide in: e:\\MINI PROJECT\\HIREIQ\\setup_ffmpeg.md")
    print("!" * 60 + "\n")
else:
    print(f"\n  ✅ FFMPEG found at: {ffmpeg_path}\n")
# ───────────────────────────────────────────────────────────────


# ── Create tables ─────────────────────────────────────────────────
def ensure_legacy_schema_columns():
    """Add newer columns to older local databases without requiring manual SQL."""
    inspector = inspect(db.engine)
    existing_tables = set(inspector.get_table_names())

    if "interview_questions" not in existing_tables:
        return

    interview_question_columns = {
        column["name"] for column in inspector.get_columns("interview_questions")
    }

    statements = []
    if "suggested_keywords" not in interview_question_columns:
        statements.append(
            "ALTER TABLE interview_questions ADD COLUMN suggested_keywords JSON NULL"
        )
    if "bank_id" not in interview_question_columns:
        statements.append(
            "ALTER TABLE interview_questions ADD COLUMN bank_id VARCHAR(50) NULL"
        )

    for statement in statements:
        db.session.execute(text(statement))

    if statements:
        db.session.commit()
        print("[app.py] Updated legacy interview_questions schema for local database")


with app.app_context():
    db.create_all()
    ensure_legacy_schema_columns()

# ── Import socket event handlers ─────────────────────────────────
import sockets.fake_job_socket  # noqa: F401, E402


# ══════════════════════════════════════════════════════════════════
#  UTILITY FUNCTIONS
# ══════════════════════════════════════════════════════════════════

def extract_years_of_experience(text):
    """Extract years of experience from text (e.g. '3+ years' → 3)."""
    matches = re.findall(r"(\d+)\+?\s*(years|year|yrs|yr)", text.lower())
    return max(int(m[0]) for m in matches) if matches else 0


# ══════════════════════════════════════════════════════════════════
#  ATS CHECK API
# ══════════════════════════════════════════════════════════════════

@app.route("/api/ats-check", methods=["POST"])
@jwt_required(optional=True)
def ats_check():
    """Full ATS analysis pipeline: parse → clean → score → feedback."""

    # ── 1. Validate input ─────────────────────────────────────────
    resume_file = request.files.get("resume")
    job_description = request.form.get("job_description")

    if not resume_file:
        return jsonify({"error": "Resume file is required"}), 400
    if not job_description:
        return jsonify({"error": "Job Description is required"}), 400

    allowed_ext = [".pdf", ".docx", ".txt"]
    if not any(resume_file.filename.lower().endswith(ext) for ext in allowed_ext):
        return jsonify({"error": f"Unsupported file type. Allowed: {', '.join(allowed_ext)}"}), 400

    try:
        # ── 2. Extract resume text ────────────────────────────────
        resume_raw, metadata = extract_resume_text(resume_file)

        if not metadata["extraction_success"]:
            return jsonify({"error": f"Failed to read resume: {metadata['error']}"}), 400
        if not resume_raw.strip():
            return jsonify({"error": "Could not extract text. File might be image-based or empty."}), 400

        # ── 3. Clean text ─────────────────────────────────────────
        resume_text = clean_text(resume_raw)
        jd_text = clean_text(job_description)
        resume_text_nlp = clean_text_nlp(resume_raw)
        jd_text_nlp = clean_text_nlp(job_description)

        # ── 4. Parse sections ─────────────────────────────────────
        sections = detect_sections(resume_raw)
        section_score = calculate_section_score(sections)

        # ── 5. Education & certifications ─────────────────────────
        education_level, education_score = extract_education_level(
            sections.get("education", "") + " " + resume_text
        )
        certifications = extract_certifications(
            sections.get("certifications", "") + " " + resume_text
        )
        project_count = count_projects(
            sections.get("projects", "") + " " + resume_text
        )

        # ── 6. Skill extraction (category-aware) ─────────────────
        jd_skills, jd_skills_by_cat = extract_jd_keywords(jd_text)
        resume_skills = extract_skills(resume_text)
        resume_skills_by_cat = extract_skills_by_category(resume_text)

        matched_skills = sorted(set(jd_skills) & set(resume_skills))
        missing_skills = sorted(set(jd_skills) - set(resume_skills))

        cat_score, category_details = calculate_category_skill_score(
            jd_skills_by_cat, resume_skills_by_cat
        )

        # ── 7. Similarity & ATS score ─────────────────────────────
        similarity = calculate_similarity(resume_text, jd_text)
        ats_score, score_breakdown = calculate_ats_score(
            jd_skills, resume_skills, similarity,
            jd_skills_by_cat=jd_skills_by_cat,
            resume_skills_by_cat=resume_skills_by_cat,
            section_score=section_score,
            resume_text=resume_text,
            jd_text=jd_text,
            sections=sections
        )
        
        # ── 7.5 Skill Gap Intelligence ────────────────────────────
        priority_gaps = analyze_skill_gaps(jd_skills, resume_skills, jd_text)

        # ── 8. Role level & experience ────────────────────────────
        role_level = detect_role_level(jd_text)
        resume_years = extract_years_of_experience(resume_text)
        jd_years_required = extract_years_of_experience(jd_text)

        if jd_years_required == 0:
            if "fresher" in jd_text or "0 year" in jd_text:
                jd_years_required = 0
            else:
                jd_years_required = 2

        if resume_years == 0 and role_level in ["fresher", "intern"]:
            resume_years = 1

        # ── 9. Fit score ──────────────────────────────────────────
        fit_score = calculate_fit_score(
            ats_score, resume_years, jd_years_required,
            education_score=education_score,
            certification_count=len(certifications),
            role_level=role_level
        )

        # ── 10. Recruiter evaluation ──────────────────────────────
        penalties, bonuses = evaluate_recruiter_adjustments(
            resume_text, role_level, resume_skills_by_cat
        )
        recruiter_score = calculate_recruiter_score(
            fit_score, penalties=penalties, bonuses=bonuses
        )

        # ── 11. Verdict & feedback ────────────────────────────────
        verdict = generate_verdict(
            ats_score, fit_score, recruiter_score,
            resume_years, jd_years_required,
            score_breakdown, priority_gaps
        )
        suggestions = generate_feedback(
            ats_score, fit_score, recruiter_score,
            priority_gaps, score_breakdown,
            category_details, section_score,
            education_level, len(certifications),
            resume_years, jd_years_required,
            role_level, penalties, bonuses
        )

        # ── 12. Build response ────────────────────────────────────
        result_data = {
            "ats_score":            round(ats_score, 2),
            "fit_score":            round(fit_score, 2),
            "recruiter_score":      round(recruiter_score, 2),
            "jd_match_percentage":  round(similarity, 2),
            "verdict":              verdict,
            "matched_skills":       matched_skills,
            "missing_skills":       missing_skills,
            "category_breakdown":   category_details,
            "category_skill_score": cat_score,
            "score_breakdown":      score_breakdown,
            "priority_gaps":        priority_gaps,
            "role_level":           role_level,
            "resume_years":         resume_years,
            "jd_years_required":    jd_years_required,
            "education_level":      education_level,
            "education_score":      education_score,
            "certifications":       certifications,
            "section_score":        section_score,
            "project_count":        project_count,
            "penalties":            penalties,
            "bonuses":              bonuses,
            "suggestions":          suggestions,
            "resume_metadata":      metadata,
        }

        # ── 13. Save to DB (logged-in users only) ─────────────────
        current_user_id = get_jwt_identity()
        if current_user_id:
            try:
                ats_entry = ATSResult(
                    user_id=int(current_user_id),
                    resume_filename=resume_file.filename,
                    job_description=job_description,
                    ats_score=round(ats_score, 2),
                    fit_score=round(fit_score, 2),
                    recruiter_score=round(recruiter_score, 2),
                    verdict=verdict.get("label", "") if isinstance(verdict, dict) else str(verdict),
                    matched_skills=matched_skills,
                    missing_skills=missing_skills,
                    suggestions=suggestions,
                    full_result=result_data,
                )
                db.session.add(ats_entry)
                db.session.commit()
            except Exception:
                db.session.rollback()

        return jsonify(result_data)

    except Exception as e:
        return jsonify({"error": f"Analysis failed: {str(e)}"}), 500



# ══════════════════════════════════════════════════════════════════
#  ATS HISTORY
# ══════════════════════════════════════════════════════════════════

@app.route("/api/ats/history", methods=["GET"])
@jwt_required()
def ats_history():
    user_id = get_jwt_identity()
    try:
        results = ATSResult.query.filter_by(user_id=int(user_id)) \
                                 .order_by(ATSResult.created_at.desc()) \
                                 .limit(20).all()
        
        return jsonify([
            {
                "id": r.id,
                "resume_filename": r.resume_filename,
                "ats_score": r.ats_score,
                "fit_score": r.fit_score,
                "verdict": r.verdict,
                "created_at": r.created_at.isoformat() if r.created_at else None
            } for r in results
        ]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ══════════════════════════════════════════════════════════════════
#  HEALTH CHECK
# ══════════════════════════════════════════════════════════════════

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "HireIQ ATS", "socketio": True})


# ══════════════════════════════════════════════════════════════════
#  SOCKET.IO EVENT HANDLERS
# ══════════════════════════════════════════════════════════════════

@socketio.on("connect")
def handle_connect():
    print("[Socket.IO] Client connected")
    emit("connected", {"status": "connected", "message": "Welcome to HireIQ Mock Interview"})


@socketio.on("disconnect")
def handle_disconnect():
    print("[Socket.IO] Client disconnected")


@socketio.on("send_frame")
def handle_frame(data):
    """Analyze webcam frame → return emotion, confidence, eye contact, posture."""
    session_id = data.get("session_id")
    frame_base64 = data.get("frame_base64", "")

    if not frame_base64:
        emit("emotion_result", {
            "session_id": session_id, "emotion": "neutral",
            "confidence": 0.0, "eye_contact": 0.0,
            "posture_score": 0.0, "error": "No frame data received"
        })
        return

    try:
        analysis = facial_analyzer.analyze_frame(frame_base64)
    except Exception as e:
        print(f"[Socket.IO] Frame analysis failed for session {session_id}: {e}")
        import traceback
        traceback.print_exc()
        emit("emotion_result", {
            "session_id": session_id,
            "emotion": "neutral",
            "raw_emotion": "error",
            "confidence": 0.0,
            "eye_contact": 0.0,
            "looking_at_camera": False,
            "posture_score": 0.0,
            "emotion_scores": {},
            "analysis_type": "error",
            "error": "Frame analysis failed"
        })
        return

    try:
        session_key = int(session_id) if session_id is not None else None
    except (TypeError, ValueError):
        session_key = None

    smoothed_analysis = analysis.copy()
    if session_key is not None:
        session_analytics_cache.append(session_key, {
            "confidence": analysis.get("confidence", 0.0),
            "eye_contact": analysis.get("eye_contact", 0.0),
            "posture": analysis.get("posture_score", 0.0),
            "emotion": analysis.get("emotion", "neutral")
        })

        recent_frames = session_analytics_cache.get(session_key, [])[-5:]
        if recent_frames:
            smoothed_analysis["confidence"] = round(
                sum(frame["confidence"] for frame in recent_frames) / len(recent_frames), 1
            )
            smoothed_analysis["eye_contact"] = round(
                sum(frame["eye_contact"] for frame in recent_frames) / len(recent_frames), 1
            )
            smoothed_analysis["posture_score"] = round(
                sum(frame["posture"] for frame in recent_frames) / len(recent_frames), 1
            )
            emotions = [frame["emotion"] for frame in recent_frames if frame.get("emotion")]
            if emotions:
                smoothed_analysis["emotion"] = max(set(emotions), key=emotions.count)

    emit("emotion_result", {
        "session_id":      session_id,
        "emotion":         smoothed_analysis.get("emotion", "neutral"),
        "raw_emotion":     analysis.get("raw_emotion", smoothed_analysis.get("emotion", "neutral")),
        "confidence":      smoothed_analysis.get("confidence", 0.0),
        "eye_contact":     smoothed_analysis.get("eye_contact", 0.0),
        "looking_at_camera": analysis.get("looking_at_camera", True),
        "posture_score":   smoothed_analysis.get("posture_score", 0.0),
        "emotion_scores":  analysis.get("emotion_scores", {}),
        "analysis_type":   analysis.get("analysis_type", "simulated"),
    })


@socketio.on("voice_chunk")
def handle_voice_chunk(data):
    """
    Live voice stats handler.
    Provides a real-time heartbeat to the UI.
    """
    energy = data.get("energy", 0)
    status_msg = "Recording..." if energy > 5 else "Silent..."
    
    emit("live_feedback", {
        "session_id": data.get("session_id"),
        "status":     "recording",
        "message":    status_msg,
        "pace":         0, # Final analysis only
        "pitch":        0, # Final analysis only
        "filler_count": 0, # Final analysis only
        "energy":       round(float(energy), 1)
    })


@socketio.on("echo_test")
def handle_echo(data):
    """Echo test for verifying Socket.IO connection."""
    emit("echo_response", {"received": data, "status": "ok"})


# ══════════════════════════════════════════════════════════════════
#  RUN SERVER
# ══════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    socketio.run(app, debug=True, host="0.0.0.0", port=5000, use_reloader=False)
