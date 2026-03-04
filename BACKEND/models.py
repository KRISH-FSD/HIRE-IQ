from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

# db is the SQLAlchemy object — it is the bridge between Python and MySQL.
# Every table you create in this file will be managed by this one object.
db = SQLAlchemy()


# ─────────────────────────────────────────────────────────────────
# TABLE 1: users
# Purpose: Stores every registered user's basic info.
# Think of this like a master record — every other table
# points back to this table using user_id (foreign key).
# ─────────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = "users"

    id         = db.Column(db.Integer, primary_key=True)          # auto-increment unique ID for each user
    name       = db.Column(db.String(100), nullable=False)        # full name, required
    email      = db.Column(db.String(150), unique=True, nullable=False)  # email must be unique
    password   = db.Column(db.String(255), nullable=False)        # stored as bcrypt hash, never plain text
    created_at = db.Column(db.DateTime, default=datetime.utcnow) # auto-filled when user is created

    # Relationships — this tells SQLAlchemy that one user can have MANY ats_results and mock_interviews.
    # backref="user" means from any ATSResult row you can do result.user to get the User who owns it.
    # lazy=True means data is only loaded from DB when you actually access it (efficient).
    ats_results     = db.relationship("ATSResult", backref="user", lazy=True)
    mock_interviews = db.relationship("MockInterview", backref="user", lazy=True)


# ─────────────────────────────────────────────────────────────────
# TABLE 2: ats_results
# Purpose: Every time a user runs an ATS check, the result is
# saved here, linked to that user via user_id.
# This allows us to show users their past ATS history.
# ─────────────────────────────────────────────────────────────────
class ATSResult(db.Model):
    __tablename__ = "ats_results"

    id              = db.Column(db.Integer, primary_key=True)
    user_id         = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)  # links to users table
    resume_filename = db.Column(db.String(255))        # name of the uploaded resume file
    job_description = db.Column(db.Text)               # the full job description text
    ats_score       = db.Column(db.Float)              # e.g. 78.5
    fit_score       = db.Column(db.Float)              # e.g. 72.0
    recruiter_score = db.Column(db.Float)              # e.g. 69.0
    verdict         = db.Column(db.String(100))        # e.g. "Strong Match"
    matched_skills  = db.Column(db.JSON)               # list of matched skills stored as JSON
    missing_skills  = db.Column(db.JSON)               # list of missing skills stored as JSON
    suggestions     = db.Column(db.JSON)               # full suggestions list as JSON
    full_result     = db.Column(db.JSON)               # entire API response saved for future use
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)


# ─────────────────────────────────────────────────────────────────
# TABLE 3: mock_interviews
# Purpose: Every time a user completes a mock interview session,
# the questions, answers, and scores are saved here.
# ─────────────────────────────────────────────────────────────────
class MockInterview(db.Model):
    __tablename__ = "mock_interviews"

    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    job_role    = db.Column(db.String(150))
    difficulty  = db.Column(db.String(50))
    total_score = db.Column(db.Float)
    questions   = db.Column(db.JSON)
    answers     = db.Column(db.JSON)
    feedback    = db.Column(db.JSON)
    num_questions    = db.Column(db.Integer, default=5)
    feedback_style   = db.Column(db.String(50), default="FAANG")
    status           = db.Column(db.String(20), default="in_progress")  # in_progress / completed
    improvement_roadmap = db.Column(db.JSON)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships to new analysis tables
    interview_questions = db.relationship("InterviewQuestion", backref="session", lazy=True, cascade="all, delete-orphan")
    facial_analyses     = db.relationship("FacialAnalysis", backref="session", lazy=True, cascade="all, delete-orphan")
    voice_analyses      = db.relationship("VoiceAnalysis", backref="session", lazy=True, cascade="all, delete-orphan")
    answer_analyses     = db.relationship("AnswerAnalysis", backref="session", lazy=True, cascade="all, delete-orphan")


# ─────────────────────────────────────────────────────────────────
# TABLE 4: interview_questions
# Purpose: Stores each interview question per session.
# ─────────────────────────────────────────────────────────────────
class InterviewQuestion(db.Model):
    __tablename__ = "interview_questions"

    id              = db.Column(db.Integer, primary_key=True)
    session_id      = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_text   = db.Column(db.Text, nullable=False)
    difficulty      = db.Column(db.String(20))       # easy / medium / hard
    order_num       = db.Column(db.Integer)           # question sequence number
    time_limit_secs = db.Column(db.Integer, default=120)


# ─────────────────────────────────────────────────────────────────
# TABLE 5: facial_analysis
# Purpose: Per-question facial emotion data from DeepFace + MediaPipe.
# ─────────────────────────────────────────────────────────────────
class FacialAnalysis(db.Model):
    __tablename__ = "facial_analysis"

    id                = db.Column(db.Integer, primary_key=True)
    session_id        = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id       = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    dominant_emotion  = db.Column(db.String(30))      # e.g. 'neutral', 'confident', 'nervous'
    confidence_score  = db.Column(db.Float)            # 0.0 – 100.0
    eye_contact_score = db.Column(db.Float)            # % of time looking at camera
    posture_score     = db.Column(db.Float)            # 0-100 posture quality
    emotion_timeline  = db.Column(db.JSON)             # [{time, emotion, score}, ...]

    question = db.relationship("InterviewQuestion", backref="facial_analysis")


# ─────────────────────────────────────────────────────────────────
# TABLE 6: voice_analysis
# Purpose: Per-question voice metrics from Whisper + Librosa.
# ─────────────────────────────────────────────────────────────────
class VoiceAnalysis(db.Model):
    __tablename__ = "voice_analysis"

    id                 = db.Column(db.Integer, primary_key=True)
    session_id         = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id        = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    transcript_text    = db.Column(db.Text)             # Whisper speech-to-text output
    pace_wpm           = db.Column(db.Float)            # words per minute (ideal: 120-160)
    pitch_avg          = db.Column(db.Float)            # average voice pitch in Hz
    energy_score       = db.Column(db.Float)            # voice energy/projection
    filler_word_count  = db.Column(db.Integer, default=0)
    filler_words_detail = db.Column(db.JSON)            # [{word, timestamp}, ...]
    clarity_score      = db.Column(db.Float)            # 0-100
    audio_file_path    = db.Column(db.String(255))      # path to saved audio file

    question = db.relationship("InterviewQuestion", backref="voice_analysis")


# ─────────────────────────────────────────────────────────────────
# TABLE 7: answer_analysis
# Purpose: Per-question AI answer evaluation from Claude/GPT.
# ─────────────────────────────────────────────────────────────────
class AnswerAnalysis(db.Model):
    __tablename__ = "answer_analysis"

    id                   = db.Column(db.Integer, primary_key=True)
    session_id           = db.Column(db.Integer, db.ForeignKey("mock_interviews.id"), nullable=False)
    question_id          = db.Column(db.Integer, db.ForeignKey("interview_questions.id"), nullable=False)
    relevance_score      = db.Column(db.Float)         # how relevant the answer is
    depth_score          = db.Column(db.Float)         # how detailed/thorough
    communication_score  = db.Column(db.Float)         # clarity and structure
    overall_answer_score = db.Column(db.Float)         # weighted average
    ai_feedback          = db.Column(db.Text)          # AI-generated specific feedback
    improvement_tips     = db.Column(db.JSON)          # list of actionable tips
    ideal_answer_hint    = db.Column(db.Text)          # hint at ideal answer

    question = db.relationship("InterviewQuestion", backref="answer_analysis")
