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
        redis_url = os.getenv("REDIS_URL") or (None if os.getenv("SERVE_FRONTEND") == "1" else "redis://localhost:6379/0")
        self.r = redis.from_url(redis_url, decode_responses=True) if redis_url else None
        self.ttl = ttl
        self._key_prefix = "hireiq:session_cache"
        self._memory_fallback = {}

    def _get_key(self, key):
        return f"{self._key_prefix}:{key}"

    def _memory_get(self, key, default=None):
        return list(self._memory_fallback.get(key, default if default is not None else []))

    def _memory_set(self, key, value):
        self._memory_fallback[key] = list(value or [])

    def _use_memory_fallback(self, action: str, exc: Exception):
        print(f"[SessionCache] Redis unavailable during {action}. Falling back to in-memory cache: {exc}")

    def __contains__(self, key):
        if self.r is None:
            return key in self._memory_fallback
        try:
            return bool(self.r.exists(self._get_key(key)))
        except redis.RedisError as exc:
            self._use_memory_fallback("__contains__", exc)
            return key in self._memory_fallback

    def __getitem__(self, key):
        """Returns all items in the session list."""
        if self.r is None:
            return self._memory_get(key, [])
        try:
            data = self.r.lrange(self._get_key(key), 0, -1)
            # Refresh TTL on access
            self.r.expire(self._get_key(key), self.ttl)
            return [json.loads(item) for item in data]
        except redis.RedisError as exc:
            self._use_memory_fallback("__getitem__", exc)
            return self._memory_get(key, [])

    def __setitem__(self, key, value):
        """Sets the whole list (clears existing)."""
        self._memory_set(key, value)
        if self.r is None:
            return
        try:
            redis_key = self._get_key(key)
            self.r.delete(redis_key)
            if value:
                for item in value:
                    self.r.rpush(redis_key, json.dumps(item))
                self.r.expire(redis_key, self.ttl)
        except redis.RedisError as exc:
            self._use_memory_fallback("__setitem__", exc)

    def get(self, key, default=None):
        if self.r is None:
            return self._memory_get(key, default)
        try:
            redis_key = self._get_key(key)
            if not self.r.exists(redis_key):
                return self._memory_get(key, default)
            return self.__getitem__(key)
        except redis.RedisError as exc:
            self._use_memory_fallback("get", exc)
            return self._memory_get(key, default)

    def pop(self, key, default=None):
        data = self.get(key, default)
        self._memory_fallback.pop(key, None)
        if self.r is None:
            return data
        try:
            redis_key = self._get_key(key)
            if data is not None:
                self.r.delete(redis_key)
                return data
        except redis.RedisError as exc:
            self._use_memory_fallback("pop", exc)
            return data
        return default

    def append(self, key, value):
        """Append a single frame analysis to the session list."""
        existing = self._memory_get(key, [])
        existing.append(value)
        self._memory_set(key, existing)
        if self.r is None:
            return
        try:
            redis_key = self._get_key(key)
            self.r.rpush(redis_key, json.dumps(value))
            self.r.expire(redis_key, self.ttl)
        except redis.RedisError as exc:
            self._use_memory_fallback("append", exc)


# Singleton used everywhere in the app
session_analytics_cache = DistributedSessionCache()
