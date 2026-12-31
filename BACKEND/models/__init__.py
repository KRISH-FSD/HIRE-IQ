# models/__init__.py — Database models for HireIQ

from extensions import db
from datetime import datetime
from sqlalchemy import Enum as SAEnum



# ══════════════════════════════════════════════════════════════════
#  USERS
# ══════════════════════════════════════════════════════════════════

class User(db.Model):
    __tablename__ = "users"

    id         = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(50))
    last_name  = db.Column(db.String(50))
    username   = db.Column(db.String(50), unique=True, nullable=False)
    name       = db.Column(db.String(100), nullable=False) # Full name
    email      = db.Column(db.String(150), unique=True, nullable=False)
    mobile     = db.Column(db.String(20))
    password   = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    ats_results     = db.relationship("ATSResult", backref="user", lazy=True)
    mock_interviews = db.relationship("MockInterview", backref="user", lazy=True)
    
    def to_dict(self):
        return {
            "id": self.id,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "username": self.username,
            "name": self.name,
            "email": self.email,
            "mobile": self.mobile,
            "is_guest": bool(self.email and self.email.endswith("@guest.hireiq.local")),
            "created_at": self.created_at.isoformat() if self.created_at else None
        }



# ══════════════════════════════════════════════════════════════════
#  ATS RESULTS
# ══════════════════════════════════════════════════════════════════

class ATSResult(db.Model):
    __tablename__ = "ats_results"

    id              = db.Column(db.Integer, primary_key=True)
    user_id         = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    resume_filename = db.Column(db.String(255))
    job_description = db.Column(db.Text)
    ats_score       = db.Column(db.Float)
    fit_score       = db.Column(db.Float)
    recruiter_score = db.Column(db.Float)
    verdict         = db.Column(db.String(100))
    matched_skills  = db.Column(db.JSON)
    missing_skills  = db.Column(db.JSON)
    suggestions     = db.Column(db.JSON)
    full_result     = db.Column(db.JSON)
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)


# ══════════════════════════════════════════════════════════════════
#  MOCK INTERVIEWS
# ══════════════════════════════════════════════════════════════════

class MockInterview(db.Model):
    __tablename__ = "mock_interviews"

    id                  = db.Column(db.Integer, primary_key=True)
    user_id             = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    job_role            = db.Column(db.String(150))
    difficulty          = db.Column(db.String(50))
    total_score         = db.Column(db.Float)
    questions           = db.Column(db.JSON)
    answers             = db.Column(db.JSON)
    feedback            = db.Column(db.JSON)
    num_questions       = db.Column(db.Integer, default=5)
    feedback_style      = db.Column(db.String(50), default="FAANG")
    status              = db.Column(db.String(20), default="in_progress")
    # Dual-mode system: 'practice' = feedback after each Q | 'interview' = feedback at end
    session_mode        = db.Column(db.String(20), default="practice")
    resume_text         = db.Column(db.Text)
    job_description     = db.Column(db.Text)
    improvement_roadmap = db.Column(db.JSON)
    created_at          = db.Column(db.DateTime, default=datetime.utcnow)

    interview_questions = db.relationship("InterviewQuestion", backref="session", lazy=True, cascade="all, delete-orphan")
    facial_analyses     = db.relationship("FacialAnalysis",    backref="session", lazy=True, cascade="all, delete-orphan")
    voice_analyses      = db.relationship("VoiceAnalysis",     backref="session", lazy=True, cascade="all, delete-orphan")
    answer_analyses     = db.relationship("AnswerAnalysis",    backref="session", lazy=True, cascade="all, delete-orphan")


# ══════════════════════════════════════════════════════════════════
#  INTERVIEW QUESTIONS
# ══════════════════════════════════════════════════════════════════

class InterviewQuestion(db.Model):
    __tablename__ = "interview_questions"

    id              = db.Column(db.Integer, primary_key=True)
    session_id      = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_text   = db.Column(db.Text, nullable=False)
    difficulty      = db.Column(db.String(20))
    order_num       = db.Column(db.Integer)
    time_limit_secs = db.Column(db.Integer, default=120)
    suggested_keywords = db.Column(db.JSON) # List of keywords for instant match
    bank_id         = db.Column(db.String(50)) # ID from enriched_question_bank.json


# ══════════════════════════════════════════════════════════════════
#  FACIAL ANALYSIS (per-question)
# ══════════════════════════════════════════════════════════════════

class FacialAnalysis(db.Model):
    __tablename__ = "facial_analysis"

    id                = db.Column(db.Integer, primary_key=True)
    session_id        = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id       = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    dominant_emotion  = db.Column(db.String(30))
    confidence_score  = db.Column(db.Float)
    eye_contact_score = db.Column(db.Float)
    posture_score     = db.Column(db.Float)
    emotion_timeline  = db.Column(db.JSON)

    question = db.relationship("InterviewQuestion", backref="facial_analysis")


# ══════════════════════════════════════════════════════════════════
#  VOICE ANALYSIS (per-question)
# ══════════════════════════════════════════════════════════════════

class VoiceAnalysis(db.Model):
    __tablename__ = "voice_analysis"

    id                  = db.Column(db.Integer, primary_key=True)
    session_id          = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id         = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    transcript_text     = db.Column(db.Text)
    pace_wpm            = db.Column(db.Float)
    pitch_avg           = db.Column(db.Float)
    energy_score        = db.Column(db.Float)
    filler_word_count   = db.Column(db.Integer, default=0)
    filler_words_detail = db.Column(db.JSON)
    clarity_score       = db.Column(db.Float)
    audio_file_path     = db.Column(db.String(255))

    question = db.relationship("InterviewQuestion", backref="voice_analysis")


# ══════════════════════════════════════════════════════════════════
#  ANSWER ANALYSIS (per-question)
# ══════════════════════════════════════════════════════════════════

class AnswerAnalysis(db.Model):
    __tablename__ = "answer_analysis"

    id                   = db.Column(db.Integer, primary_key=True)
    session_id           = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id          = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    relevance_score      = db.Column(db.Float)
    depth_score          = db.Column(db.Float)
    communication_score  = db.Column(db.Float)
    overall_answer_score = db.Column(db.Float)
    ai_feedback          = db.Column(db.Text)
    improvement_tips     = db.Column(db.JSON)
    ideal_answer_hint    = db.Column(db.Text)

    question = db.relationship("InterviewQuestion", backref="answer_analysis")


# ══════════════════════════════════════════════════════════════════
#  AI ROADMAPS
# ══════════════════════════════════════════════════════════════════

class Roadmap(db.Model):
    __tablename__ = "roadmaps"

    id               = db.Column(db.Integer, primary_key=True)
    user_id          = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    target_role      = db.Column(db.String(150), nullable=False)
    confidence_score = db.Column(db.Integer)
    market_demand    = db.Column(db.String(50))
    difficulty       = db.Column(db.String(50))
    full_data        = db.Column(db.JSON)  # Stores the entire Gemini response
    created_at       = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationship to user
    user_rel = db.relationship("User", backref=db.backref("roadmaps", lazy=True))


# ══════════════════════════════════════════════════════════════════
#  TOKEN BLOCKLIST
# ══════════════════════════════════════════════════════════════════

class TokenBlocklist(db.Model):
    __tablename__ = "token_blocklist"

    id         = db.Column(db.Integer, primary_key=True)
    jti        = db.Column(db.String(36), nullable=False, index=True)
    type       = db.Column(db.String(16), nullable=False) # access or refresh
    user_id    = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", backref="tokens")


# ══════════════════════════════════════════════════════════════════
#  OTP RECORDS
# ══════════════════════════════════════════════════════════════════

class OTPRecord(db.Model):
    __tablename__ = "otp_records"

    id         = db.Column(db.Integer, primary_key=True)
    email      = db.Column(db.String(120), nullable=False, index=True)
    otp_code   = db.Column(db.String(64), nullable=False)
    purpose    = db.Column(db.String(20), default="registration") # registration, reset
    expires_at = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def is_expired(self):
        return datetime.utcnow() > self.expires_at


# ══════════════════════════════════════════════════════════════════
#  TRAINING SESSIONS  (AI Coach Mode)
# ══════════════════════════════════════════════════════════════════

class TrainingSession(db.Model):
    """
    Top-level container for one guided training loop.
    Mirrors MockInterview but is purpose-built for the coaching
    product: 3 modes, adaptive difficulty, per-Q coach cards,
    and a structured final report.
    """
    __tablename__ = "training_sessions"

    id               = db.Column(db.Integer, primary_key=True)
    user_id          = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    # ── Mode & Settings ────────────────────────────────────────────
    training_mode    = db.Column(
        SAEnum("domain", "resume", "hr", name="training_mode_enum"),
        nullable=False,
        default="domain"
    )
    difficulty       = db.Column(
        SAEnum("easy", "medium", "hard", name="difficulty_enum"),
        nullable=False,
        default="medium"
    )
    num_questions    = db.Column(db.Integer, default=5)     # 3 | 5 | 10
    feedback_style   = db.Column(
        SAEnum("quick", "detailed", "both", name="feedback_style_enum"),
        default="quick"
    )
    job_role         = db.Column(db.String(150))            # domain / resume mode
    resume_text      = db.Column(db.Text)                   # resume mode

    # ── Session State ──────────────────────────────────────────────
    status           = db.Column(
        SAEnum("active", "completed", "abandoned", name="training_status_enum"),
        default="active"
    )
    current_q_index  = db.Column(db.Integer, default=0)     # 0-based index of current Q

    # ── Aggregate Scores (populated on completion) ─────────────────
    overall_score    = db.Column(db.Float)
    comm_score       = db.Column(db.Float)
    confidence_score = db.Column(db.Float)
    topic_performance = db.Column(db.JSON)   # {topic: avg_score, ...}
    weak_areas       = db.Column(db.JSON)    # list of weak skill tags
    strong_areas     = db.Column(db.JSON)    # list of strong skill tags
    final_report     = db.Column(db.JSON)    # full report JSON from report_generator

    # ── Timestamps ─────────────────────────────────────────────────
    created_at       = db.Column(db.DateTime, default=datetime.utcnow)
    completed_at     = db.Column(db.DateTime, nullable=True)

    # ── Relationships ──────────────────────────────────────────────
    user      = db.relationship("User",             backref=db.backref("training_sessions", lazy=True))
    questions = db.relationship("TrainingQuestion", backref="session", lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id":              self.id,
            "user_id":         self.user_id,
            "training_mode":   self.training_mode,
            "difficulty":      self.difficulty,
            "num_questions":   self.num_questions,
            "feedback_style":  self.feedback_style,
            "job_role":        self.job_role,
            "status":          self.status,
            "current_q_index": self.current_q_index,
            "overall_score":   self.overall_score,
            "comm_score":      self.comm_score,
            "confidence_score":self.confidence_score,
            "weak_areas":      self.weak_areas,
            "strong_areas":    self.strong_areas,
            "created_at":      self.created_at.isoformat() if self.created_at else None,
            "completed_at":    self.completed_at.isoformat() if self.completed_at else None,
        }


# ══════════════════════════════════════════════════════════════════
#  TRAINING QUESTIONS  (AI Coach Mode — per-question record)
# ══════════════════════════════════════════════════════════════════

class TrainingQuestion(db.Model):
    """
    One question + answer + coach card within a TrainingSession.
    coach_feedback stores the full structured JSON returned by the
    AI coaching layer (5 dimensions + strengths/improvements/sample).
    """
    __tablename__ = "training_questions"

    id               = db.Column(db.Integer, primary_key=True)
    session_id       = db.Column(db.Integer, db.ForeignKey("training_sessions.id"), nullable=False)

    # ── Question Metadata ─────────────────────────────────────────
    question_text    = db.Column(db.Text, nullable=False)
    question_type    = db.Column(db.String(30))              # domain | resume | hr
    difficulty       = db.Column(db.String(20))              # may differ from session (adaptive)
    order_num        = db.Column(db.Integer)                 # 1-based display order
    bank_id          = db.Column(db.String(50))              # links to enriched_question_bank.json
    skill_tag        = db.Column(db.String(100))             # e.g. "system design", "clarity"

    # ── Answer Capture ────────────────────────────────────────────
    transcript       = db.Column(db.Text)                    # STT output
    audio_path       = db.Column(db.String(255))             # local / cloud path
    answered_at      = db.Column(db.DateTime, nullable=True)

    # ── Scores (5 coaching dimensions) ────────────────────────────
    fast_score       = db.Column(db.Float)                   # quick Groq score
    relevance_score  = db.Column(db.Float)
    clarity_score    = db.Column(db.Float)
    structure_score  = db.Column(db.Float)
    confidence_score = db.Column(db.Float)
    correctness_score = db.Column(db.Float)
    overall_score    = db.Column(db.Float)                   # weighted composite

    # ── Coach Output ─────────────────────────────────────────────
    coach_feedback   = db.Column(db.JSON)    # Full coaching JSON (see contract in plan)
    sample_answer    = db.Column(db.Text)    # Denormalised from coach_feedback for speed
    next_action      = db.Column(db.Text)    # Denormalised one-liner action tip

    # ── Status ───────────────────────────────────────────────────
    status           = db.Column(
        SAEnum("pending", "answered", "evaluated", name="tq_status_enum"),
        default="pending"
    )

    def to_dict(self):
        return {
            "id":               self.id,
            "session_id":       self.session_id,
            "question_text":    self.question_text,
            "question_type":    self.question_type,
            "difficulty":       self.difficulty,
            "order_num":        self.order_num,
            "skill_tag":        self.skill_tag,
            "transcript":       self.transcript,
            "fast_score":       self.fast_score,
            "overall_score":    self.overall_score,
            "coach_feedback":   self.coach_feedback,
            "sample_answer":    self.sample_answer,
            "next_action":      self.next_action,
            "status":           self.status,
            "answered_at":      self.answered_at.isoformat() if self.answered_at else None,
        }


# ══════════════════════════════════════════════════════════════════
#  SKILL PROGRESS  (Cross-session tracker — powers Progress Dashboard)
# ══════════════════════════════════════════════════════════════════

class SkillProgress(db.Model):
    """
    One row per (user, skill_tag) pair.  Updated after every
    TrainingQuestion evaluation to track improvement over time.
    Powers the radar chart and weak-area recommendations.
    """
    __tablename__ = "skill_progress"

    id            = db.Column(db.Integer, primary_key=True)
    user_id       = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    skill_tag     = db.Column(db.String(100), nullable=False)   # e.g. "system design"

    # ── Rolling Statistics ────────────────────────────────────────
    avg_score     = db.Column(db.Float, default=0.0)
    last_score    = db.Column(db.Float)
    best_score    = db.Column(db.Float)
    attempt_count = db.Column(db.Integer, default=0)
    trend         = db.Column(
        SAEnum("improving", "declining", "stable", name="skill_trend_enum"),
        default="stable"
    )

    # ── Timestamps ───────────────────────────────────────────────
    first_seen    = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at    = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # ── Relationships ─────────────────────────────────────────────
    user = db.relationship("User", backref=db.backref("skill_progress", lazy=True))

    # ── Unique constraint: one row per user+skill ─────────────────
    __table_args__ = (
        db.UniqueConstraint("user_id", "skill_tag", name="uq_user_skill"),
    )

    def update_with_new_score(self, new_score: float):
        """Rolling average update + trend detection."""
        prev_avg = self.avg_score or 0.0
        self.attempt_count += 1
        # Exponential moving average (weight recent scores more)
        alpha = 0.3
        self.avg_score  = round(alpha * new_score + (1 - alpha) * prev_avg, 2)
        self.last_score = new_score
        self.best_score = max(self.best_score or 0.0, new_score)
        self.updated_at = datetime.utcnow()

        # Trend logic
        delta = new_score - prev_avg
        if delta > 5:
            self.trend = "improving"
        elif delta < -5:
            self.trend = "declining"
        else:
            self.trend = "stable"

    def to_dict(self):
        return {
            "skill_tag":     self.skill_tag,
            "avg_score":     self.avg_score,
            "last_score":    self.last_score,
            "best_score":    self.best_score,
            "attempt_count": self.attempt_count,
            "trend":         self.trend,
            "updated_at":    self.updated_at.isoformat() if self.updated_at else None,
        }
