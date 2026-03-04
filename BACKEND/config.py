# config.py — Central configuration for HireIQ backend
# This class holds all sensitive settings in one place.
# In production, these values should come from environment variables.

import os

class Config:
    # MySQL connection string
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        "mysql+pymysql://root:%40Krish316208@127.0.0.1:3306/hireiq_db"
    )

    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Secret key for signing JWT tokens
    JWT_SECRET_KEY = os.environ.get(
        "JWT_SECRET_KEY",
        "hireiq-super-secret-key-change-in-production"
    )

    # Anthropic Claude API key (required for Phases 2-4)
    ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")

    # File upload settings
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50 MB max upload

    # Redis URL for Celery (background tasks)
    REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")