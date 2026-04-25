# models/__init__.py — Database models for HireIQ

from extensions import db
from datetime import datetime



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
    otp_code   = db.Column(db.String(6), nullable=False)
    purpose    = db.Column(db.String(20), default="registration") # registration, reset
    expires_at = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def is_expired(self):
        return datetime.utcnow() > self.expires_at
