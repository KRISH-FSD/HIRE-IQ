"""
Database Migration Script for Mock Interview Module
Run this ONCE to add the new columns and tables.

Usage:
    python migrate_mock.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app, db

MIGRATIONS = [
    # ─── 1. Add new columns to mock_interviews ───
    "ALTER TABLE mock_interviews ADD COLUMN num_questions INT DEFAULT 5;",
    "ALTER TABLE mock_interviews ADD COLUMN feedback_style VARCHAR(50) DEFAULT 'FAANG';",
    "ALTER TABLE mock_interviews ADD COLUMN status VARCHAR(20) DEFAULT 'in_progress';",
    "ALTER TABLE mock_interviews ADD COLUMN resume_text TEXT;",
    "ALTER TABLE mock_interviews ADD COLUMN job_description TEXT;",
    "ALTER TABLE mock_interviews ADD COLUMN improvement_roadmap JSON;",

    # ─── 2. Create interview_questions table ───
    """CREATE TABLE IF NOT EXISTS interview_questions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        question_text TEXT NOT NULL,
        difficulty VARCHAR(50),
        order_num INT DEFAULT 0,
        time_limit INT DEFAULT 120,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES mock_interviews(id) ON DELETE CASCADE
    );""",

    # ─── 3. Create facial_analysis table ───
    """CREATE TABLE IF NOT EXISTS facial_analysis (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        question_id INT,
        dominant_emotion VARCHAR(50),
        confidence_score FLOAT DEFAULT 0,
        eye_contact_score FLOAT DEFAULT 0,
        posture_score FLOAT DEFAULT 0,
        emotion_timeline JSON,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES mock_interviews(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES interview_questions(id) ON DELETE SET NULL
    );""",

    # ─── 4. Create voice_analysis table ───
    """CREATE TABLE IF NOT EXISTS voice_analysis (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        question_id INT,
        transcript TEXT,
        pace_wpm FLOAT DEFAULT 0,
        pitch_avg FLOAT DEFAULT 0,
        energy_score FLOAT DEFAULT 0,
        filler_word_count INT DEFAULT 0,
        filler_words JSON,
        clarity_score FLOAT DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES mock_interviews(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES interview_questions(id) ON DELETE SET NULL
    );""",

    # ─── 5. Create answer_analysis table ───
    """CREATE TABLE IF NOT EXISTS answer_analysis (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        question_id INT,
        relevance_score FLOAT DEFAULT 0,
        depth_score FLOAT DEFAULT 0,
        communication_score FLOAT DEFAULT 0,
        overall_answer_score FLOAT DEFAULT 0,
        ai_feedback TEXT,
        improvement_tips JSON,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES mock_interviews(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES interview_questions(id) ON DELETE SET NULL
    );""",
]


def run_migration():
    with app.app_context():
        conn = db.engine.connect()
        success = 0
        skipped = 0

        for i, sql in enumerate(MIGRATIONS):
            try:
                conn.execute(db.text(sql))
                conn.commit()
                label = sql.strip().split('\n')[0][:80]
                print(f"  ✅ [{i+1}/{len(MIGRATIONS)}] {label}")
                success += 1
            except Exception as e:
                err_msg = str(e)
                if "Duplicate column" in err_msg or "already exists" in err_msg:
                    print(f"  ⏭️  [{i+1}/{len(MIGRATIONS)}] Already exists — skipped")
                    skipped += 1
                else:
                    print(f"  ❌ [{i+1}/{len(MIGRATIONS)}] Error: {err_msg}")

        conn.close()
        print(f"\n🎉 Migration complete! ({success} applied, {skipped} skipped)")


if __name__ == "__main__":
    print("🔄 Running Mock Interview DB Migration...\n")
    run_migration()
