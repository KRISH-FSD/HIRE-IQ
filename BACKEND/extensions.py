# extensions.py — Shared Flask extensions (avoids circular imports)

from flask_sqlalchemy import SQLAlchemy
from flask_socketio import SocketIO
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import time
import threading

db = SQLAlchemy()
socketio = SocketIO()
limiter = Limiter(key_func=get_remote_address, default_limits=["200 per day", "50 per hour"])


# ── BUG-04 FIX: TTL-bounded session analytics cache ──────────────────────────
# Replaces the raw unbounded dict that caused memory leaks on long-running servers.
# Each session entry auto-expires after SESSION_CACHE_TTL_SECONDS of inactivity,
# and a background thread prunes expired entries every 5 minutes.

SESSION_CACHE_TTL_SECONDS = 2 * 60 * 60  # 2 hours


class TTLSessionCache:
    """Thread-safe in-memory cache with per-session TTL expiry.
    Mimics dict interface so existing code needs no changes.
    Replace with Redis.hset/hgetall in production.
    """

    def __init__(self, ttl: int = SESSION_CACHE_TTL_SECONDS):
        self._store: dict[int, list] = {}
        self._timestamps: dict[int, float] = {}
        self._ttl = ttl
        self._lock = threading.Lock()
        self._start_pruner()

    # ── dict-like interface ──
    def __contains__(self, key):
        return key in self._store

    def __getitem__(self, key):
        with self._lock:
            self._timestamps[key] = time.time()  # refresh on access
            return self._store[key]

    def __setitem__(self, key, value):
        with self._lock:
            self._store[key] = value
            self._timestamps[key] = time.time()

    def get(self, key, default=None):
        with self._lock:
            if key in self._store:
                self._timestamps[key] = time.time()
                return self._store[key]
            return default

    def pop(self, key, default=None):
        with self._lock:
            self._timestamps.pop(key, None)
            return self._store.pop(key, default)

    def append(self, key, value):
        with self._lock:
            bucket = self._store.setdefault(key, [])
            bucket.append(value)
            self._timestamps[key] = time.time()

    # ── Internal pruning ──
    def _prune(self):
        """Remove entries that have not been touched within the TTL."""
        cutoff = time.time() - self._ttl
        with self._lock:
            expired = [k for k, ts in self._timestamps.items() if ts < cutoff]
            for k in expired:
                self._store.pop(k, None)
                self._timestamps.pop(k, None)
            if expired:
                print(f"[TTLSessionCache] 🧹 Pruned {len(expired)} stale session(s): {expired}")

    def _start_pruner(self):
        """Background daemon thread that runs pruning every 5 minutes."""
        def _loop():
            while True:
                time.sleep(300)  # every 5 minutes
                try:
                    self._prune()
                except Exception as e:
                    print(f"[TTLSessionCache] ⚠️ Prune error: {e}")
        t = threading.Thread(target=_loop, daemon=True)
        t.start()


# Singleton used everywhere in the app
session_analytics_cache = TTLSessionCache()
