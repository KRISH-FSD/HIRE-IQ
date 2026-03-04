# app.py — HireIQ ATS Backend API

# ⚠️ IMPORTANT: Import mediapipe BEFORE flask_socketio/eventlet
# eventlet monkey-patches Python and can break mediapipe internals
try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    print("[app.py] ✅ MediaPipe Tasks API pre-imported")
except ImportError:
    print("[app.py] ⚠️ MediaPipe not installed")

# Pre-import facial analyzer (uses mediapipe imported above)
from services.facial_analyzer import facial_analyzer

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
from flask_socketio import SocketIO, emit
import re
import random

# Core ATS imports
from ats_system.resume_parser import extract_resume_text
from ats_system.text_utils import clean_text, clean_text_nlp, normalize_skill
from ats_system.ats_logic import (
    extract_skills,
    extract_skills_by_category,
    extract_jd_keywords,
    calculate_similarity,
    calculate_category_skill_score,
    calculate_ats_score
)
from ats_system.section_parser import (
    detect_sections,
    extract_education_level,
    extract_certifications,
    count_projects,
    calculate_section_score
)
from ats_system.fit_logic import calculate_fit_score
from ats_system.recruiter_logic import (
    detect_role_level,
    calculate_recruiter_score,
    evaluate_recruiter_adjustments
)
from ats_system.feedback_engine import generate_feedback, generate_verdict

# DB + Auth imports
from models import db, ATSResult
from flask_migrate import Migrate
from routes.auth import auth_bp
from routes.mock_interview import mock_bp

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# ─── Socket.IO Setup (real-time WebSocket) ─────────────────────
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="eventlet")

# ─── Database & Auth Config ────────────────────────────────────
# SQLALCHEMY_DATABASE_URI tells Flask which database to connect to.
# Format: mysql+pymysql://username:password@host:port/database_name
# pymysql is the Python driver that actually talks to MySQL.
app.config["SQLALCHEMY_DATABASE_URI"] = "mysql+pymysql://root:%40Krish316208@127.0.0.1:3306/hireiq_db"

# Disable a feature that sends a signal on every DB change — not needed, saves memory.
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Secret key used to sign JWT tokens — keep this private in production.
app.config["JWT_SECRET_KEY"] = "hireiq-super-secret-key-change-in-production"

# Attach SQLAlchemy to the Flask app — now db knows which app it belongs to.
db.init_app(app)

# Flask-Migrate bridges Flask, SQLAlchemy and Alembic (the migration engine).
# It watches your models.py and can generate SQL to update the DB when you change it.
Migrate(app, db)

Bcrypt(app)
JWTManager(app)

# Register blueprints
app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(mock_bp, url_prefix="/api/mock")

# Auto-create tables if they don't exist (safety net alongside migrations)
with app.app_context():
    db.create_all()
# ============================================================
# UTILITY FUNCTIONS
# ============================================================

def extract_years_of_experience(text):
    """Extract years of experience from text."""
    matches = re.findall(r"(\d+)\+?\s*(years|year|yrs|yr)", text.lower())
    if matches:
        return max(int(m[0]) for m in matches)
    return 0


# ============================================================
# ATS CHECK API — ADVANCED PIPELINE
# ============================================================

@app.route("/api/ats-check", methods=["POST"])
@jwt_required(optional=True)
def ats_check():
    # ---- INPUT VALIDATION ----
    resume_file = request.files.get("resume")
    job_description = request.form.get("job_description")

    if not resume_file:
        return jsonify({"error": "Resume file is required"}), 400
    if not job_description:
        return jsonify({"error": "Job Description is required"}), 400

    # Check file type
    allowed_extensions = [".pdf", ".docx", ".txt"]
    filename = resume_file.filename.lower()
    if not any(filename.endswith(ext) for ext in allowed_extensions):
        return jsonify({
            "error": f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}"
        }), 400

    try:
        # ====================================================
        # STEP 1: Extract resume text + metadata
        # ====================================================
        resume_raw, metadata = extract_resume_text(resume_file)

        if not metadata["extraction_success"]:
            return jsonify({
                "error": f"Failed to read resume: {metadata['error']}"
            }), 400

        if not resume_raw.strip():
            return jsonify({
                "error": "Could not extract any text from the resume. The file might be image-based or empty."
            }), 400

        # ====================================================
        # STEP 2: Clean text (basic + NLP)
        # ====================================================
        resume_text = clean_text(resume_raw)
        jd_text = clean_text(job_description)

        resume_text_nlp = clean_text_nlp(resume_raw)
        jd_text_nlp = clean_text_nlp(job_description)

        # ====================================================
        # STEP 3: Section parsing
        # ====================================================
        sections = detect_sections(resume_raw)
        section_score = calculate_section_score(sections)

        # ====================================================
        # STEP 4: Education & Certifications
        # ====================================================
        education_level, education_score = extract_education_level(
            sections.get("education", "") + " " + resume_text
        )
        certifications = extract_certifications(
            sections.get("certifications", "") + " " + resume_text
        )
        project_count = count_projects(
            sections.get("projects", "") + " " + resume_text
        )

        # ====================================================
        # STEP 5: Skill extraction (category-aware)
        # ====================================================
        jd_skills, jd_skills_by_cat = extract_jd_keywords(jd_text)
        resume_skills = extract_skills(resume_text)
        resume_skills_by_cat = extract_skills_by_category(resume_text)

        matched_skills = list(set(jd_skills) & set(resume_skills))
        missing_skills = list(set(jd_skills) - set(resume_skills))

        # Category-wise breakdown
        cat_score, category_details = calculate_category_skill_score(
            jd_skills_by_cat, resume_skills_by_cat
        )

        # ====================================================
        # STEP 6: Similarity score
        # ====================================================
        similarity = calculate_similarity(resume_text, jd_text)

        # ====================================================
        # STEP 7: ATS score
        # ====================================================
        ats_score = calculate_ats_score(
            jd_skills, resume_skills, similarity,
            jd_skills_by_cat=jd_skills_by_cat,
            resume_skills_by_cat=resume_skills_by_cat,
            section_score=section_score
        )

        # ====================================================
        # STEP 8: Role level & Experience
        # ====================================================
        role_level = detect_role_level(jd_text)

        resume_years = extract_years_of_experience(resume_text)
        jd_years_required = extract_years_of_experience(jd_text)

        if jd_years_required == 0:
            if "fresher" in jd_text or "0 year" in jd_text:
                jd_years_required = 0
            else:
                jd_years_required = 2

        # Fresher-safe experience
        if resume_years == 0 and role_level in ["fresher", "intern"]:
            resume_years = 1

        # ====================================================
        # STEP 9: Fit score (multi-factor)
        # ====================================================
        fit_score = calculate_fit_score(
            ats_score,
            resume_years,
            jd_years_required,
            education_score=education_score,
            certification_count=len(certifications),
            role_level=role_level
        )

        # ====================================================
        # STEP 10: Recruiter evaluation
        # ====================================================
        penalties, bonuses = evaluate_recruiter_adjustments(
            resume_text, role_level, resume_skills_by_cat
        )

        recruiter_score = calculate_recruiter_score(
            fit_score,
            penalties=penalties,
            bonuses=bonuses
        )

        # ====================================================
        # STEP 11: Verdict & Feedback
        # ====================================================
        verdict = generate_verdict(
            ats_score, fit_score, recruiter_score,
            resume_years, jd_years_required
        )

        suggestions = generate_feedback(
            ats_score, fit_score, recruiter_score,
            matched_skills, missing_skills,
            category_details, section_score,
            education_level, len(certifications),
            resume_years, jd_years_required,
            role_level, penalties, bonuses
        )

        # ====================================================
        # STEP 12: Rich API Response
        # ====================================================
        result_data = {
            # --- Core Scores ---
            "ats_score": round(ats_score, 2),
            "fit_score": round(fit_score, 2),
            "recruiter_score": round(recruiter_score, 2),
            "jd_match_percentage": round(similarity, 2),

            # --- Verdict ---
            "verdict": verdict,

            # --- Skills Breakdown ---
            "matched_skills": sorted(matched_skills),
            "missing_skills": sorted(missing_skills),
            "category_breakdown": category_details,
            "category_skill_score": cat_score,

            # --- Experience ---
            "role_level": role_level,
            "resume_years": resume_years,
            "jd_years_required": jd_years_required,

            # --- Education & Certs ---
            "education_level": education_level,
            "education_score": education_score,
            "certifications": certifications,

            # --- Resume Quality ---
            "section_score": section_score,
            "project_count": project_count,

            # --- Adjustments ---
            "penalties": penalties,
            "bonuses": bonuses,

            # --- Suggestions ---
            "suggestions": suggestions,

            # --- Resume Metadata ---
            "resume_metadata": metadata
        }

        # ====================================================
        # STEP 13: Save to DB (only for logged-in users)
        # ====================================================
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
                    matched_skills=sorted(matched_skills),
                    missing_skills=sorted(missing_skills),
                    suggestions=suggestions,
                    full_result=result_data,
                )
                db.session.add(ats_entry)
                db.session.commit()
            except Exception:
                db.session.rollback()

        return jsonify(result_data)

    except Exception as e:
        return jsonify({
            "error": f"Analysis failed: {str(e)}"
        }), 500


# ============================================================
# HEALTH CHECK
# ============================================================

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "HireIQ ATS", "socketio": True})


# ════════════════════════════════════════════════════════════════════
# SOCKET.IO EVENT HANDLERS
# Real-time bidirectional communication for live interview analysis
# ════════════════════════════════════════════════════════════════════

@socketio.on("connect")
def handle_connect():
    print(f"[Socket.IO] Client connected")
    emit("connected", {"status": "connected", "message": "Welcome to HireIQ Mock Interview"})


@socketio.on("disconnect")
def handle_disconnect():
    print(f"[Socket.IO] Client disconnected")


@socketio.on("send_frame")
def handle_frame(data):
    """Receives webcam frame from React, analyzes with MediaPipe.
    Returns emotion, confidence, eye contact score, and posture score."""

    session_id = data.get("session_id")
    frame_base64 = data.get("frame_base64", "")

    if not frame_base64:
        emit("emotion_result", {
            "session_id": session_id,
            "emotion": "neutral",
            "confidence": 50.0,
            "eye_contact": 70.0,
            "posture_score": 70.0,
            "error": "No frame data received"
        })
        return

    # Run full analysis pipeline
    result = facial_analyzer.analyze_frame(frame_base64)

    emit("emotion_result", {
        "session_id": session_id,
        "emotion": result.get("emotion", "neutral"),
        "raw_emotion": result.get("raw_emotion", "neutral"),
        "confidence": result.get("confidence", 50.0),
        "eye_contact": result.get("eye_contact", 70.0),
        "looking_at_camera": result.get("looking_at_camera", True),
        "posture_score": result.get("posture_score", 70.0),
        "emotion_scores": result.get("emotion_scores", {}),
        "analysis_type": result.get("analysis_type", "simulated")
    })


@socketio.on("voice_chunk")
def handle_voice_chunk(data):
    """Receives audio chunks during recording for live analysis.
    Phase 1: Returns placeholder live feedback.
    Phase 3: Will use Librosa for real-time voice stats."""
    session_id = data.get("session_id")
    result = {
        "session_id": session_id,
        "pace": round(random.uniform(110, 170), 1),
        "pitch": round(random.uniform(100, 250), 1),
        "filler_count": random.randint(0, 3)
    }
    emit("live_feedback", result)


@socketio.on("echo_test")
def handle_echo(data):
    """Echo test for verifying Socket.IO connection."""
    emit("echo_response", {"received": data, "status": "ok"})


if __name__ == "__main__":
    socketio.run(app, debug=True, host="0.0.0.0", port=5000)
