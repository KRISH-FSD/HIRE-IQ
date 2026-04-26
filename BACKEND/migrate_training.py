"""
migrate_training.py
────────────────────────────────────────────────
Phase 1 — AI Training Coach: Create new tables
  • training_sessions
  • training_questions
  • skill_progress

Safe to re-run: checks table existence first.
Supports MySQL (production) and SQLite (dev).

Run once from the BACKEND directory:
  venv\\Scripts\\python.exe migrate_training.py
"""

import os
import sys

# ─── Minimal env setup — no TensorFlow / MediaPipe imports ───────
from dotenv import load_dotenv
load_dotenv()

from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text, inspect

print("=" * 60)
print("  HireIQ - AI Training Coach Migration")
print("  Phase 1: training_sessions, training_questions, skill_progress")
print("=" * 60)

# ─── Bare-bones Flask app (no extensions that pull heavy libs) ────
app = Flask(__name__)
db_url = os.environ.get("DATABASE_URL", "sqlite:///hireiq_dev.db")
app.config["SQLALCHEMY_DATABASE_URI"] = db_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db = SQLAlchemy(app)

with app.app_context():
    inspector  = inspect(db.engine)
    dialect    = db.engine.dialect.name          # 'mysql' | 'sqlite' | 'postgresql'
    existing   = inspector.get_table_names()

    print(f"\n  Database dialect : {dialect}")
    print(f"  Existing tables  : {', '.join(existing) if existing else '(none)'}\n")

    # ── Helper: run SQL and report ────────────────────────────────
    def run_sql(label: str, sql: str):
        try:
            with db.engine.begin() as conn:
                conn.execute(text(sql))
            print(f"  [SUCCESS] {label}")
        except Exception as e:
            print(f"  [FAILED] {label} -- {e}")
            sys.exit(1)

    # ═══════════════════════════════════════════════════════════════
    #  TABLE 1 — training_sessions
    # ═══════════════════════════════════════════════════════════════
    if "training_sessions" in existing:
        print("  [SKIPPING] training_sessions already exists.")
    else:
        print("  Creating training_sessions ...")
        if dialect == "mysql":
            run_sql("training_sessions", """
                CREATE TABLE training_sessions (
                    id                INT AUTO_INCREMENT PRIMARY KEY,
                    user_id           INT NOT NULL,
                    training_mode     ENUM('domain','resume','hr') NOT NULL DEFAULT 'domain',
                    difficulty        ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
                    num_questions     INT DEFAULT 5,
                    feedback_style    ENUM('quick','detailed','both') DEFAULT 'quick',
                    job_role          VARCHAR(150),
                    resume_text       LONGTEXT,
                    status            ENUM('active','completed','abandoned') DEFAULT 'active',
                    current_q_index   INT DEFAULT 0,
                    overall_score     FLOAT,
                    comm_score        FLOAT,
                    confidence_score  FLOAT,
                    topic_performance JSON,
                    weak_areas        JSON,
                    strong_areas      JSON,
                    final_report      JSON,
                    created_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
                    completed_at      DATETIME,
                    CONSTRAINT fk_ts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """)
        elif dialect == "postgresql":
            run_sql("training_sessions (enum types)", """
                DO $$ BEGIN
                    CREATE TYPE training_mode_enum AS ENUM ('domain','resume','hr');
                    CREATE TYPE difficulty_enum    AS ENUM ('easy','medium','hard');
                    CREATE TYPE feedback_style_enum AS ENUM ('quick','detailed','both');
                    CREATE TYPE training_status_enum AS ENUM ('active','completed','abandoned');
                EXCEPTION WHEN duplicate_object THEN null;
                END $$;
            """)
            run_sql("training_sessions", """
                CREATE TABLE training_sessions (
                    id                SERIAL PRIMARY KEY,
                    user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    training_mode     training_mode_enum NOT NULL DEFAULT 'domain',
                    difficulty        difficulty_enum    NOT NULL DEFAULT 'medium',
                    num_questions     INTEGER DEFAULT 5,
                    feedback_style    feedback_style_enum DEFAULT 'quick',
                    job_role          VARCHAR(150),
                    resume_text       TEXT,
                    status            training_status_enum DEFAULT 'active',
                    current_q_index   INTEGER DEFAULT 0,
                    overall_score     FLOAT,
                    comm_score        FLOAT,
                    confidence_score  FLOAT,
                    topic_performance JSONB,
                    weak_areas        JSONB,
                    strong_areas      JSONB,
                    final_report      JSONB,
                    created_at        TIMESTAMP DEFAULT NOW(),
                    completed_at      TIMESTAMP
                );
            """)
        else:  # SQLite
            run_sql("training_sessions", """
                CREATE TABLE training_sessions (
                    id                INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id           INTEGER NOT NULL,
                    training_mode     TEXT NOT NULL DEFAULT 'domain',
                    difficulty        TEXT NOT NULL DEFAULT 'medium',
                    num_questions     INTEGER DEFAULT 5,
                    feedback_style    TEXT DEFAULT 'quick',
                    job_role          TEXT,
                    resume_text       TEXT,
                    status            TEXT DEFAULT 'active',
                    current_q_index   INTEGER DEFAULT 0,
                    overall_score     REAL,
                    comm_score        REAL,
                    confidence_score  REAL,
                    topic_performance TEXT,
                    weak_areas        TEXT,
                    strong_areas      TEXT,
                    final_report      TEXT,
                    created_at        TEXT DEFAULT (datetime('now')),
                    completed_at      TEXT,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                );
            """)

    # ═══════════════════════════════════════════════════════════════
    #  TABLE 2 — training_questions
    # ═══════════════════════════════════════════════════════════════
    if "training_questions" in existing:
        print("  [SKIPPING] training_questions already exists.")
    else:
        print("  Creating training_questions ...")
        if dialect == "mysql":
            run_sql("training_questions", """
                CREATE TABLE training_questions (
                    id                INT AUTO_INCREMENT PRIMARY KEY,
                    session_id        INT NOT NULL,
                    question_text     LONGTEXT NOT NULL,
                    question_type     VARCHAR(30),
                    difficulty        VARCHAR(20),
                    order_num         INT,
                    bank_id           VARCHAR(50),
                    skill_tag         VARCHAR(100),
                    transcript        LONGTEXT,
                    audio_path        VARCHAR(255),
                    answered_at       DATETIME,
                    fast_score        FLOAT,
                    relevance_score   FLOAT,
                    clarity_score     FLOAT,
                    structure_score   FLOAT,
                    confidence_score  FLOAT,
                    correctness_score FLOAT,
                    overall_score     FLOAT,
                    coach_feedback    JSON,
                    sample_answer     LONGTEXT,
                    next_action       TEXT,
                    status            ENUM('pending','answered','evaluated') DEFAULT 'pending',
                    CONSTRAINT fk_tq_session FOREIGN KEY (session_id) REFERENCES training_sessions(id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """)
        elif dialect == "postgresql":
            run_sql("training_questions (enum types)", """
                DO $$ BEGIN
                    CREATE TYPE tq_status_enum AS ENUM ('pending','answered','evaluated');
                EXCEPTION WHEN duplicate_object THEN null;
                END $$;
            """)
            run_sql("training_questions", """
                CREATE TABLE training_questions (
                    id                SERIAL PRIMARY KEY,
                    session_id        INTEGER NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
                    question_text     TEXT NOT NULL,
                    question_type     VARCHAR(30),
                    difficulty        VARCHAR(20),
                    order_num         INTEGER,
                    bank_id           VARCHAR(50),
                    skill_tag         VARCHAR(100),
                    transcript        TEXT,
                    audio_path        VARCHAR(255),
                    answered_at       TIMESTAMP,
                    fast_score        FLOAT,
                    relevance_score   FLOAT,
                    clarity_score     FLOAT,
                    structure_score   FLOAT,
                    confidence_score  FLOAT,
                    correctness_score FLOAT,
                    overall_score     FLOAT,
                    coach_feedback    JSONB,
                    sample_answer     TEXT,
                    next_action       TEXT,
                    status            tq_status_enum DEFAULT 'pending'
                );
            """)
        else:  # SQLite
            run_sql("training_questions", """
                CREATE TABLE training_questions (
                    id                INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id        INTEGER NOT NULL,
                    question_text     TEXT NOT NULL,
                    question_type     TEXT,
                    difficulty        TEXT,
                    order_num         INTEGER,
                    bank_id           TEXT,
                    skill_tag         TEXT,
                    transcript        TEXT,
                    audio_path        TEXT,
                    answered_at       TEXT,
                    fast_score        REAL,
                    relevance_score   REAL,
                    clarity_score     REAL,
                    structure_score   REAL,
                    confidence_score  REAL,
                    correctness_score REAL,
                    overall_score     REAL,
                    coach_feedback    TEXT,
                    sample_answer     TEXT,
                    next_action       TEXT,
                    status            TEXT DEFAULT 'pending',
                    FOREIGN KEY (session_id) REFERENCES training_sessions(id)
                );
            """)

    # ═══════════════════════════════════════════════════════════════
    #  TABLE 3 — skill_progress
    # ═══════════════════════════════════════════════════════════════
    if "skill_progress" in existing:
        print("  [SKIPPING] skill_progress already exists.")
    else:
        print("  Creating skill_progress ...")
        if dialect == "mysql":
            run_sql("skill_progress", """
                CREATE TABLE skill_progress (
                    id            INT AUTO_INCREMENT PRIMARY KEY,
                    user_id       INT NOT NULL,
                    skill_tag     VARCHAR(100) NOT NULL,
                    avg_score     FLOAT DEFAULT 0.0,
                    last_score    FLOAT,
                    best_score    FLOAT,
                    attempt_count INT DEFAULT 0,
                    trend         ENUM('improving','declining','stable') DEFAULT 'stable',
                    first_seen    DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    UNIQUE KEY uq_user_skill (user_id, skill_tag),
                    CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """)
        elif dialect == "postgresql":
            run_sql("skill_progress (enum types)", """
                DO $$ BEGIN
                    CREATE TYPE skill_trend_enum AS ENUM ('improving','declining','stable');
                EXCEPTION WHEN duplicate_object THEN null;
                END $$;
            """)
            run_sql("skill_progress", """
                CREATE TABLE skill_progress (
                    id            SERIAL PRIMARY KEY,
                    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    skill_tag     VARCHAR(100) NOT NULL,
                    avg_score     FLOAT DEFAULT 0.0,
                    last_score    FLOAT,
                    best_score    FLOAT,
                    attempt_count INTEGER DEFAULT 0,
                    trend         skill_trend_enum DEFAULT 'stable',
                    first_seen    TIMESTAMP DEFAULT NOW(),
                    updated_at    TIMESTAMP DEFAULT NOW(),
                    UNIQUE (user_id, skill_tag)
                );
            """)
        else:  # SQLite
            run_sql("skill_progress", """
                CREATE TABLE skill_progress (
                    id            INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id       INTEGER NOT NULL,
                    skill_tag     TEXT NOT NULL,
                    avg_score     REAL DEFAULT 0.0,
                    last_score    REAL,
                    best_score    REAL,
                    attempt_count INTEGER DEFAULT 0,
                    trend         TEXT DEFAULT 'stable',
                    first_seen    TEXT DEFAULT (datetime('now')),
                    updated_at    TEXT DEFAULT (datetime('now')),
                    UNIQUE (user_id, skill_tag),
                    FOREIGN KEY (user_id) REFERENCES users(id)
                );
            """)

    # ─── Final verification ───────────────────────────────────────
    print("\n  Verifying final table list ...")
    final_tables = inspect(db.engine).get_table_names()
    new_tables   = ["training_sessions", "training_questions", "skill_progress"]
    all_good     = all(t in final_tables for t in new_tables)

    for t in new_tables:
        status = "[OK]" if t in final_tables else "[MISSING]"
        print(f"    {status}  {t}")

    print()
    if all_good:
        print("  [SUCCESS] Phase 1 migration complete - all 3 tables ready.")
    else:
        print("  [ERROR] Some tables are missing. Check errors above.")
        sys.exit(1)

    print("=" * 60)
