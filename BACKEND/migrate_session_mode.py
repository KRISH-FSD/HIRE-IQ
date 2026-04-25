"""
migrate_session_mode.py
────────────────────────
Adds the `session_mode` column to mock_interviews table.
Supports both MySQL (production) and SQLite (dev).

Run once:
  cd BACKEND
  venv\Scripts\python.exe migrate_session_mode.py
"""
import os, sys

# ─── minimal env setup so we don't trigger TF / MediaPipe imports ────────────
from dotenv import load_dotenv
load_dotenv()

from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text, inspect

# bare-bones app — no extensions that pull TensorFlow
app = Flask(__name__)
db_url = os.environ.get("DATABASE_URL", "sqlite:///hireiq_dev.db")
app.config["SQLALCHEMY_DATABASE_URI"] = db_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db = SQLAlchemy(app)

with app.app_context():
    inspector = inspect(db.engine)
    columns   = [col["name"] for col in inspector.get_columns("mock_interviews")]

    if "session_mode" in columns:
        print("✅  Column `session_mode` already exists — nothing to do.")
    else:
        dialect = db.engine.dialect.name          # 'mysql' | 'sqlite' | 'postgresql'

        if dialect == "mysql":
            sql = text(
                "ALTER TABLE mock_interviews "
                "ADD COLUMN session_mode VARCHAR(20) NOT NULL DEFAULT 'practice'"
            )
        elif dialect == "postgresql":
            sql = text(
                "ALTER TABLE mock_interviews "
                "ADD COLUMN IF NOT EXISTS session_mode VARCHAR(20) NOT NULL DEFAULT 'practice'"
            )
        else:  # sqlite
            sql = text(
                "ALTER TABLE mock_interviews "
                "ADD COLUMN session_mode TEXT NOT NULL DEFAULT 'practice'"
            )

        with db.engine.begin() as conn:
            conn.execute(sql)

        print(f"✅  Column `session_mode` added successfully ({dialect}).")

print("Migration complete.")
