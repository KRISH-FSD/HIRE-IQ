from flask_socketio import emit, join_room, leave_room
from extensions import socketio
import traceback

@socketio.on("join_training_session")
def handle_join_training_session(data):
    session_id = data.get("session_id")
    if session_id:
        join_room(str(session_id))
        print(f"[Socket.IO] Client joined training room: {session_id}")
        emit("training_status", {"status": "joined", "session_id": session_id})

@socketio.on("leave_training_session")
def handle_leave_training_session(data):
    session_id = data.get("session_id")
    if session_id:
        leave_room(str(session_id))
        print(f"[Socket.IO] Client left training room: {session_id}")
