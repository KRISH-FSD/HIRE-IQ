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
    user_id     = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)  # links to users table
    job_role    = db.Column(db.String(150))   # e.g. "Software Engineer"
    difficulty  = db.Column(db.String(50))    # e.g. "Easy", "Medium", "Hard"
    total_score = db.Column(db.Float)         # overall interview score
    questions   = db.Column(db.JSON)          # list of questions asked
    answers     = db.Column(db.JSON)          # user's answers
    feedback    = db.Column(db.JSON)          # per-question AI feedback
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
