# routes/fake_job.py — Fake Job Detection API

import uuid
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
import eventlet

from services.fake_job_service import FakeJobService
from models.scan_history import ScanHistory
from extensions import db

fake_job_bp = Blueprint("fake_job", __name__, url_prefix="/api/fake-job")
_svc = FakeJobService()


# ══════════════════════════════════════════════════════════════════
#  ANALYZE JOB POSTING
# ══════════════════════════════════════════════════════════════════

@fake_job_bp.post("/analyze")
@jwt_required()
def analyze():
    uid  = get_jwt_identity()
    data = request.get_json(force=True)
    mode = data.get("mode")
    inp  = data.get("input", "").strip()

    if mode not in ("url", "paste") or not inp:
        return jsonify({"message": "Invalid request. Provide 'mode' (url/paste) and 'input'."}), 400

    sid = str(uuid.uuid4())

    # Fetch text from URL or use pasted text directly
    if mode == "url":
        text, preview = _svc.fetch_url(inp)
        if not text:
            return jsonify({"message": "Could not fetch URL. Try pasting text instead."}), 422
    else:
        text, preview = inp, _svc.extract_preview(inp)

    # Save initial record (convert uid to int for MySQL)
    try:
        user_id_int = int(uid)
    except (ValueError, TypeError):
        return jsonify({"message": "Invalid user identity"}), 401

    rec = ScanHistory(
        session_id=sid, user_id=user_id_int, mode=mode, raw_input=inp,
        job_title=preview.get("title"), company=preview.get("company"),
        status="pending"
    )
    db.session.add(rec)
    db.session.commit()

    # Capture the Flask app reference for the background thread
    flask_app = current_app._get_current_object()

    # Spawn background analysis (results streamed via SocketIO)
    eventlet.spawn(_svc.run_analysis, sid, text, user_id_int, flask_app)

    return jsonify({"sessionId": sid, "jobPreview": preview}), 200


# ══════════════════════════════════════════════════════════════════
#  SCAN HISTORY
# ══════════════════════════════════════════════════════════════════

@fake_job_bp.get("/history")
@jwt_required()
def get_history():
    uid   = get_jwt_identity()
    scans = ScanHistory.query.filter_by(user_id=int(uid)) \
                             .order_by(ScanHistory.created_at.desc()) \
                             .limit(20).all()
    return jsonify([s.to_dict() for s in scans]), 200
