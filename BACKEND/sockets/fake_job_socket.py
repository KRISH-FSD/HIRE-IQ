"""sockets/fake_job_socket.py — Fake Job Detection SocketIO Events"""
from flask_socketio import join_room, emit
from extensions import socketio

# In-memory registry of sessions that are ready for analysis
_ready_sessions = set()


def is_session_ready(session_id):
    """Check if a client has joined the detection room."""
    return session_id in _ready_sessions


def mark_session_complete(session_id):
    """Clean up after analysis completes."""
    _ready_sessions.discard(session_id)


# NOTE: Do NOT register @socketio.on("connect") or @socketio.on("disconnect") here.
# They are already registered in app.py. Registering them again would OVERRIDE
# the app.py handlers, breaking mock-interview socket connections.

@socketio.on("start_detection")
def on_start(data):
    sid = data.get("sessionId")
    if not sid:
        emit("detection_error", {"message": "No session ID"})
        return
    from flask import current_app, session
    if current_app.config.get("PRODUCTION"):
        from models.scan_history import ScanHistory
        if not isinstance(sid, str) or not ScanHistory.query.filter_by(
            session_id=sid, user_id=session["socket_uid"]
        ).first():
            emit("detection_error", {"message": "Invalid scan session"})
            return
    join_room(sid)
    _ready_sessions.add(sid)
    emit("detection_stage", {
        "stage": "connecting",
        "message": "Connected to HIREIQ detection engine",
        "detail": f"Session {sid[:8]}… ready"
    }, room=sid)
