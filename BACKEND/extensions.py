# extensions.py — Shared Flask extensions (avoids circular imports)

from flask_sqlalchemy import SQLAlchemy
from flask_socketio import SocketIO
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

db = SQLAlchemy()
socketio = SocketIO()
limiter = Limiter(key_func=get_remote_address, default_limits=["200 per day", "50 per hour"])


# ── SCALABILITY FIX: Redis-backed Distributed Session Cache ───────────────────
# Replaces the process-local in-memory dict with a global Redis store.
# This ensures that facial analysis snapshots captured by Worker A can be
# retrieved by Worker B during answer submission.

import redis
import json
import os

class DistributedSessionCache:
    """Redis-backed distributed cache with dict-like interface.
    Ensures state consistency across multi-worker deployments.
    """

    def __init__(self, ttl: int = 7200):
        redis_url = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
        self.r = redis.from_url(redis_url, decode_responses=True)
        self.ttl = ttl
        self._key_prefix = "hireiq:session_cache"

    def _get_key(self, key):
        return f"{self._key_prefix}:{key}"

    def __contains__(self, key):
        return self.r.exists(self._get_key(key))

    def __getitem__(self, key):
        """Returns all items in the session list."""
        data = self.r.lrange(self._get_key(key), 0, -1)
        # Refresh TTL on access
        self.r.expire(self._get_key(key), self.ttl)
        return [json.loads(item) for item in data]

    def __setitem__(self, key, value):
        """Sets the whole list (clears existing)."""
        redis_key = self._get_key(key)
        self.r.delete(redis_key)
        if value:
            for item in value:
                self.r.rpush(redis_key, json.dumps(item))
            self.r.expire(redis_key, self.ttl)

    def get(self, key, default=None):
        redis_key = self._get_key(key)
        if not self.r.exists(redis_key):
            return default
        return self.__getitem__(key)

    def pop(self, key, default=None):
        redis_key = self._get_key(key)
        data = self.get(key)
        if data is not None:
            self.r.delete(redis_key)
            return data
        return default

    def append(self, key, value):
        """Append a single frame analysis to the session list."""
        redis_key = self._get_key(key)
        self.r.rpush(redis_key, json.dumps(value))
        self.r.expire(redis_key, self.ttl)


# Singleton used everywhere in the app
session_analytics_cache = DistributedSessionCache()
