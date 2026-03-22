# extensions.py — Shared Flask extensions (avoids circular imports)

from flask_sqlalchemy import SQLAlchemy
from flask_socketio import SocketIO
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

db = SQLAlchemy()
socketio = SocketIO()
limiter = Limiter(key_func=get_remote_address, default_limits=["200 per day", "50 per hour"])

# Session Analytics Cache
# In production, use Redis. For local dev, a global dict is fine.
session_analytics_cache = {}
