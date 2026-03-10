import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ── Database ──────────────────────────────────────────────
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        "mysql+pymysql://root:%40Krish316208@127.0.0.1:3306/hireiq_db"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── Authentication ────────────────────────────────────────
    JWT_SECRET_KEY = os.environ.get(
        "JWT_SECRET_KEY",
        "hireiq-super-secret-key-change-in-production"
    )

    # ── Anthropic Claude API ──────────────────────────────────
    ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")

    # ── Google Gemini API ─────────────────────────────────────
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

    # ── xAI Grok API ─────────────────────────────────────────
    GROK_API_KEY = os.environ.get("GROK_API_KEY", "")

    # ── File Uploads ──────────────────────────────────────────
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50 MB

    # ── Google Safe Browsing API ──────────────────────────────
    GOOGLE_SAFE_BROWSING_KEY = os.environ.get("GOOGLE_SAFE_BROWSING_KEY", "")

    # ── Redis (background tasks) ──────────────────────────────
    REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")