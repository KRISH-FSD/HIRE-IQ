# app.py â€” HireIQ ATS Backend API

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

# â”€â”€ Pre-import MediaPipe â”€â”€â”€â”€
try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    print("[app.py] âœ… MediaPipe Tasks API pre-imported")
except ImportError:
    print("[app.py] âš ï¸ MediaPipe not installed")

from services.facial_analyzer import facial_analyzer
import atexit


@atexit.register
def close_landmarkers():
    for name in ("face_landmarker", "pose_landmarker"):
        detector = getattr(facial_analyzer, name, None)
        if detector is not None:
            detector.close()
            setattr(facial_analyzer, name, None)


# â”€â”€ Standard imports â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
from flask import Flask, request, jsonify, session
from itsdangerous import URLSafeTimedSerializer, BadData
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity, verify_jwt_in_request
from flask_socketio import emit
from flask_migrate import Migrate
import re
import random
from sqlalchemy import inspect, text
from werkzeug.exceptions import HTTPException

# â”€â”€ ATS System imports â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
from ats_system.analyzer_service import analyze_resume_file

# â”€â”€ DB, Auth & Route imports â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
from config import Config
from extensions import db, socketio, limiter, session_analytics_cache
from models import ATSResult, TokenBlocklist
from routes.auth import auth_bp
from routes.mock_interview import mock_bp
from routes.fake_job import fake_job_bp
from routes.roadmap import roadmap_bp
##from routes.training import training_bp

# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  APP FACTORY
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

# â”€â”€ Initialize App â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app = Flask(__name__)
app.config.from_object(Config)
if Config.PRODUCTION:
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1)
    if Config.FIREBASE_HOSTING:
        from firebase_session import install_firebase_session
        install_firebase_session(app)
    else:
        @app.after_request
        def prevent_api_caching(response):
            if request.path.startswith("/api/"):
                response.headers["Cache-Control"] = "private, no-store"
            return response


# â”€â”€ CORS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CORS(app, supports_credentials=True, origins=Config.ALLOWED_ORIGINS)

@app.errorhandler(Exception)
def handle_exception(e):
    """Global error handler to return JSON even for crashes."""
    if isinstance(e, HTTPException):
        return jsonify({
            "message": e.name,
            "error": e.description,
        }), e.code

    # Log the full error to server console for the developer
    print(f"ðŸ”¥ UNHANDLED ERROR: {str(e)}")
    import traceback
    traceback.print_exc()
    
    # Do not leak internal error strings/paths to the client
    # Return a generic message instead
    response = jsonify({
        "message": "Internal Server Error",
        "error": "A server-side error occurred. Please contact support."
    })
    return response, 500


def get_optional_jwt_identity_safely():
    """Return a logged-in user id when present, but never block public ATS scans."""
    try:
        verify_jwt_in_request(optional=True)
        user_id = get_jwt_identity()
        return int(user_id) if user_id else None
    except Exception as exc:
        print(f"[ATS] Ignoring invalid optional auth token: {exc}")
        return None


# â”€â”€ Initialize extensions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
db.init_app(app)
migrate = Migrate(app, db)
Bcrypt(app)
jwt = JWTManager(app)
limiter.init_app(app)
socketio.init_app(app, cors_allowed_origins=Config.ALLOWED_ORIGINS or None, async_mode="eventlet")


@jwt.unauthorized_loader
def handle_missing_jwt(reason):
    return jsonify({"message": "Unauthorized", "error": reason}), 401


@jwt.invalid_token_loader
def handle_invalid_jwt(reason):
    return jsonify({"message": "Invalid token", "error": reason}), 422


@jwt.expired_token_loader
def handle_expired_jwt(jwt_header, jwt_payload):
    return jsonify({"message": "Token expired", "error": "Please log in again."}), 401


@jwt.revoked_token_loader
def handle_revoked_jwt(jwt_header, jwt_payload):
    return jsonify({"message": "Token revoked", "error": "Please log in again."}), 401

# â”€â”€ Celery (Async Tasks) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# celery = make_celery(app)
# app.extensions['celery'] = celery

# â”€â”€ JWT Token Blocklist â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
@jwt.token_in_blocklist_loader
def check_if_token_revoked(jwt_header, jwt_payload: dict) -> bool:
    jti = jwt_payload["jti"]
    token = db.session.query(TokenBlocklist.id).filter_by(jti=jti).scalar()
    return token is not None

# â”€â”€ Register blueprints â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(mock_bp, url_prefix="/api/mock")
app.register_blueprint(fake_job_bp)
app.register_blueprint(roadmap_bp, url_prefix="/api/roadmap")
##app.register_blueprint(training_bp, url_prefix="/api/training")


# â”€â”€ FFMPEG Diagnostic Check â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import shutil
ffmpeg_path = shutil.which("ffmpeg")
if not ffmpeg_path:
    print("\n" + "!" * 60)
    print("  ðŸš¨ WARNING: FFMPEG NOT FOUND   ")
    print("!" * 60)
    print("  Voice analysis (Pace, Pitch, Fillers) will NOT work. ")
    print("  Please follow the setup guide in: e:\\MINI PROJECT\\HIREIQ\\setup_ffmpeg.md")
    print("!" * 60 + "\n")
else:
    print(f"\n  âœ… FFMPEG found at: {ffmpeg_path}\n")
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€


# â”€â”€ Create tables â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
def ensure_legacy_schema_columns():
    """Add newer columns to older local databases without requiring manual SQL."""
    inspector = inspect(db.engine)
    existing_tables = set(inspector.get_table_names())

    statements = []

    if "interview_questions" in existing_tables:
        interview_question_columns = {
            column["name"] for column in inspector.get_columns("interview_questions")
        }

        if "suggested_keywords" not in interview_question_columns:
            statements.append(
                "ALTER TABLE interview_questions ADD COLUMN suggested_keywords JSON NULL"
            )
        if "bank_id" not in interview_question_columns:
            statements.append(
                "ALTER TABLE interview_questions ADD COLUMN bank_id VARCHAR(50) NULL"
            )

    if "otp_records" in existing_tables and db.engine.dialect.name == "mysql":
        otp_columns = {
            column["name"]: column for column in inspector.get_columns("otp_records")
        }
        otp_code_type = otp_columns.get("otp_code", {}).get("type")
        if getattr(otp_code_type, "length", None) and otp_code_type.length < 64:
            statements.append(
                "ALTER TABLE otp_records MODIFY otp_code VARCHAR(64) NOT NULL"
            )

    for statement in statements:
        db.session.execute(text(statement))

    if statements:
        db.session.commit()
        print("[app.py] Updated legacy interview_questions schema for local database")


with app.app_context():
    db.create_all()
    ensure_legacy_schema_columns()

# â”€â”€ Import socket event handlers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import sockets.fake_job_socket  # noqa: F401, E402


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  UTILITY FUNCTIONS
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

def extract_years_of_experience(text):
    """Extract years of experience from text (e.g. '3+ years' â†’ 3)."""
    matches = re.findall(r"(\d+)\+?\s*(years|year|yrs|yr)", text.lower())
    return max(int(m[0]) for m in matches) if matches else 0


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  ATS CHECK API
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

@app.route("/api/ats-check", methods=["POST"])
def ats_check():
    """Final ATS analysis pipeline. Saves history for logged-in users."""
    resume_file = request.files.get("resume")
    job_description = request.form.get("job_description")
    try:
        result_data, status = analyze_resume_file(resume_file, job_description, mode="final")
    except Exception as exc:
        import traceback
        print(f"[ATS] Final scan failed: {exc}")
        traceback.print_exc()
        return jsonify({
            "message": "ATS Analyzer Error",
            "error": f"ATS analysis failed: {str(exc)}",
        }), 500
    if status != 200:
        return jsonify(result_data), status

    current_user_id = get_optional_jwt_identity_safely()
    if current_user_id:
        try:
            ats_entry = ATSResult(
                user_id=int(current_user_id),
                resume_filename=resume_file.filename if resume_file else "",
                job_description=job_description or "",
                ats_score=result_data.get("ats_score", 0),
                fit_score=result_data.get("fit_score", 0),
                recruiter_score=result_data.get("recruiter_score", 0),
                verdict=(result_data.get("verdict") or {}).get("label", ""),
                matched_skills=result_data.get("matched_skills", []),
                missing_skills=result_data.get("missing_skills", []),
                suggestions=result_data.get("suggestions", []),
                full_result=result_data,
            )
            db.session.add(ats_entry)
            db.session.commit()
        except Exception as exc:
            print(f"[ATS] Could not save scan history: {exc}")
            db.session.rollback()

    return jsonify(result_data)


@app.route("/api/ats/preview", methods=["POST"])
def ats_preview():
    """Real-time ATS analysis preview. Never saves to history."""
    try:
        result_data, status = analyze_resume_file(
            request.files.get("resume"),
            request.form.get("job_description"),
            mode="preview",
        )
    except Exception as exc:
        import traceback
        print(f"[ATS] Preview scan failed: {exc}")
        traceback.print_exc()
        return jsonify({
            "message": "ATS Analyzer Error",
            "error": f"ATS preview failed: {str(exc)}",
        }), 500
    return jsonify(result_data), status


#  ATS HISTORY
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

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


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  HEALTH CHECK
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

@app.route("/api/health", methods=["GET"])
@limiter.exempt
def health():
    return jsonify({"status": "ok", "service": "HireIQ ATS", "socketio": True})


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  SOCKET.IO EVENT HANDLERS
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

@app.post("/api/socket-ticket")
@jwt_required()
def socket_ticket():
    signer = URLSafeTimedSerializer(app.config["JWT_SECRET_KEY"], salt="hireiq-socket")
    return jsonify(ticket=signer.dumps(get_jwt_identity()))


@socketio.on("connect")
def handle_connect(auth=None):
    if Config.PRODUCTION:
        if not isinstance(auth, dict) or not isinstance(auth.get("ticket"), str):
            return False
        signer = URLSafeTimedSerializer(app.config["JWT_SECRET_KEY"], salt="hireiq-socket")
        try:
            session["socket_uid"] = int(signer.loads(auth["ticket"], max_age=60))
        except (BadData, ValueError, TypeError):
            return False
    print("[Socket.IO] Client connected")
    emit("connected", {"status": "connected", "message": "Welcome to HireIQ Mock Interview"})


@socketio.on("disconnect")
def handle_disconnect():
    print("[Socket.IO] Client disconnected")


@socketio.on("send_frame")
def handle_frame(data):
    """Analyze webcam frame â†’ return emotion, confidence, eye contact, posture."""
    session_id = data.get("session_id")
    frame_base64 = data.get("frame_base64", "")

    if Config.PRODUCTION:
        from models import MockInterview
        if not str(session_id).isdigit():
            return
        if session.get("interview_id") != session_id:
            if not MockInterview.query.filter_by(id=session_id, user_id=session["socket_uid"]).first():
                return
            session["interview_id"] = session_id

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


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
#  RUN SERVER
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

if Config.SERVE_FRONTEND:
    from frontend import register_frontend
    register_frontend(app, limiter)


if __name__ == "__main__":
    socketio.run(app, debug=not Config.PRODUCTION, host="0.0.0.0", port=int(os.getenv("PORT", "5000")), use_reloader=False)
