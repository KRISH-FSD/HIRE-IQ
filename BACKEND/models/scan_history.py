# models/scan_history.py — Fake Job Scan History

from datetime import datetime
from extensions import db


class ScanHistory(db.Model):
    __tablename__ = "fake_job_scans"

    id          = db.Column(db.Integer, primary_key=True)
    session_id  = db.Column(db.String(36), unique=True, nullable=False, index=True)
    user_id     = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    mode        = db.Column(db.String(10), nullable=False)
    raw_input   = db.Column(db.Text, nullable=False)
    job_title   = db.Column(db.String(200))
    company     = db.Column(db.String(200))
    status      = db.Column(db.String(20), default="pending")
    risk_score  = db.Column(db.Integer)
    flags_count = db.Column(db.Integer, default=0)
    result_json = db.Column(db.Text)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "sessionId":  self.session_id,
            "jobTitle":   self.job_title,
            "company":    self.company,
            "riskScore":  self.risk_score,
            "flagsCount": self.flags_count,
            "status":     self.status,
            "mode":       self.mode,
            "createdAt":  self.created_at.isoformat() if self.created_at else None,
        }
