import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ── Database ──────────────────────────────────────────────
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── Authentication ────────────────────────────────────────
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY")

    # ── Anthropic Claude API ──────────────────────────────────
    ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")

    # ── Google Gemini API ─────────────────────────────────────
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
    GEMINI_API_KEY_MOCK = os.environ.get("GEMINI_API_KEY_MOCK", GEMINI_API_KEY)
    GEMINI_API_KEY_ROADMAP = os.environ.get("GEMINI_API_KEY_ROADMAP", GEMINI_API_KEY)

    # ── xAI Grok API ─────────────────────────────────────────
    GROK_API_KEY = os.environ.get("GROK_API_KEY", "")

    # ── File Uploads ──────────────────────────────────────────
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50 MB

    # ── Google Safe Browsing API ──────────────────────────────
    GOOGLE_SAFE_BROWSING_KEY = os.environ.get("GOOGLE_SAFE_BROWSING_KEY", "")
    GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")

    # ── Redis (background tasks) ──────────────────────────────
    REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

    # ── JWT Advanced Security ─────────────────────────────────
    JWT_TOKEN_LOCATION = ['cookies']
    JWT_ACCESS_COOKIE_PATH = '/'
    JWT_REFRESH_COOKIE_PATH = '/api/auth/refresh'
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_ACCESS_CSRF_HEADER_NAME = 'X-CSRF-TOKEN'
    JWT_REFRESH_CSRF_HEADER_NAME = 'X-CSRF-TOKEN'
    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60  # 60 minutes
    JWT_REFRESH_TOKEN_EXPIRES = 7 * 24 * 60 * 60  # 7 days
    JWT_COOKIE_SECURE = False  # Set to True in production (HTTPS)
    JWT_COOKIE_HTTPONLY = False  # Set to False for local dev to debug headers/CSRF
    JWT_COOKIE_SAMESITE = None # Allow cross-port cookies on localhost

    # ── AI Training Coach ─────────────────────────────────────────
    TRAINING_MAX_QUESTIONS      = 10    # Hard cap per session
    ADAPTIVE_DIFFICULTY_WINDOW  = 3     # Look at last N answers to decide next difficulty
    COACH_FEEDBACK_TIMEOUT      = 8     # Seconds before fast-feedback fallback kicks in
    SKILL_TREND_DELTA_THRESHOLD = 5.0   # Score delta to trigger improving/declining trend