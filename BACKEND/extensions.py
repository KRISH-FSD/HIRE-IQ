# extensions.py — Shared Flask extensions (avoids circular imports)

from flask_sqlalchemy import SQLAlchemy
from flask_socketio import SocketIO

db = SQLAlchemy()
socketio = SocketIO()
