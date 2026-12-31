import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ── Database ──────────────────────────────────────────────
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL") or os.getenv("MYSQL_URL")
    if not SQLALCHEMY_DATABASE_URI and os.getenv("FIREBASE_HOSTING") != "1":
        SQLALCHEMY_DATABASE_URI = "sqlite:///hireiq.sqlite"
    if SQLALCHEMY_DATABASE_URI and SQLALCHEMY_DATABASE_URI.startswith("mysql://"):
        SQLALCHEMY_DATABASE_URI = SQLALCHEMY_DATABASE_URI.replace("mysql://", "mysql+pymysql://", 1)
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

    # ── JWT Advanced Security ─────────────────────────────────
    JWT_TOKEN_LOCATION = ['cookies']
    JWT_ACCESS_COOKIE_PATH = '/'
    JWT_REFRESH_COOKIE_PATH = '/api/auth/refresh'
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_ACCESS_CSRF_HEADER_NAME = 'X-CSRF-TOKEN'
    JWT_REFRESH_CSRF_HEADER_NAME = 'X-CSRF-TOKEN'
    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60  # 60 minutes
    JWT_REFRESH_TOKEN_EXPIRES = 7 * 24 * 60 * 60  # 7 days
    FIREBASE_HOSTING = os.getenv("FIREBASE_HOSTING") == "1"
    SERVE_FRONTEND = os.getenv("SERVE_FRONTEND") == "1"
    PRODUCTION = SERVE_FRONTEND or FIREBASE_HOSTING
    JWT_COOKIE_SECURE = PRODUCTION
    JWT_COOKIE_SAMESITE = "Lax"
    ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
    if PRODUCTION:
        ALLOWED_ORIGINS = [v.strip() for v in os.getenv("ALLOWED_ORIGINS", "").replace("+", ",").split(",") if v.strip()]
        if SERVE_FRONTEND and os.getenv("RAILWAY_PUBLIC_DOMAIN"):
            ALLOWED_ORIGINS.append("https://" + os.environ["RAILWAY_PUBLIC_DOMAIN"])
        if (FIREBASE_HOSTING and not ALLOWED_ORIGINS) or any(not v.startswith("https://") or "*" in v for v in ALLOWED_ORIGINS):
            raise ValueError("Set ALLOWED_ORIGINS to explicit HTTPS origins")
        if not JWT_SECRET_KEY or len(JWT_SECRET_KEY) < 32:
            raise ValueError("Supply a strong JWT_SECRET_KEY of at least 32 characters")
        if not SQLALCHEMY_DATABASE_URI or (FIREBASE_HOSTING and SQLALCHEMY_DATABASE_URI.startswith("sqlite")):
            raise ValueError("Supply a persistent DATABASE_URL")
        if SQLALCHEMY_DATABASE_URI.startswith("sqlite"):
            if SQLALCHEMY_DATABASE_URI.endswith(":memory:") or SQLALCHEMY_DATABASE_URI == "sqlite://":
                raise ValueError("Use a file-backed SQLite database in production")
            SQLALCHEMY_ENGINE_OPTIONS = {"connect_args": {"timeout": 15}}
        else:
            SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 1200}
        RATELIMIT_STORAGE_URI = os.getenv("REDIS_URL") or "memory://"
