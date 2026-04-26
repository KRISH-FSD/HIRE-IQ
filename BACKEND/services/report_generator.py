from models import TrainingSession, TrainingQuestion, SkillProgress
from extensions import db
import datetime

class ReportGenerator:
    """Generates the final session report and updates skill tracking."""

    def generate_session_report(self, session_id: int):
        session = TrainingSession.query.get(session_id)
        if not session:
            return None

        questions = TrainingQuestion.query.filter_by(session_id=session_id, status="answered").all()
        
        if not questions:
            # Fallback if no questions answered
            session.final_report = {
                "summary": "Session completed without answered questions.",
                "strengths": [],
                "weaknesses": []
            }
            db.session.commit()
            return session.final_report

        total_overall = 0
        total_comm = 0
        total_conf = 0
        topic_scores = {}
        
        for q in questions:
            total_overall += q.overall_score or 0
            
            fb = q.coach_feedback or {}
            total_comm += fb.get("clarity", q.overall_score or 0)
            total_conf += fb.get("confidence", q.overall_score or 0)
            
            tag = q.skill_tag or "general"
            if tag not in topic_scores:
                topic_scores[tag] = []
            topic_scores[tag].append(q.overall_score or 0)
            
            # Update SkillProgress table
            self._update_skill_progress(session.user_id, tag, q.overall_score or 0)

        num_q = len(questions)
        session.overall_score = round(total_overall / num_q, 1)
        session.comm_score = round(total_comm / num_q, 1)
        session.confidence_score = round(total_conf / num_q, 1)
        
        # Topic Performance JSON
        perf = {tag: round(sum(scores)/len(scores), 1) for tag, scores in topic_scores.items()}
        session.topic_performance = perf
        
        # Sort to find strong/weak areas
        sorted_perf = sorted(perf.items(), key=lambda x: x[1])
        weak_areas = [k for k, v in sorted_perf[:2] if v < 75]
        strong_areas = [k for k, v in sorted_perf[-2:] if v >= 75]
        
        session.weak_areas = weak_areas
        session.strong_areas = strong_areas
        
        session.final_report = {
            "summary": f"You completed a {session.training_mode} training session with an average score of {session.overall_score}. Check the insights below.",
            "metrics": {
                "overall": session.overall_score,
                "communication": session.comm_score,
                "confidence": session.confidence_score
            },
            "topics": perf
        }
        
        db.session.commit()
        return session.final_report

    def _update_skill_progress(self, user_id, tag, score):
        """Update the rolling average for a skill tag."""
        progress = SkillProgress.query.filter_by(user_id=user_id, skill_tag=tag).first()
        if not progress:
            progress = SkillProgress(
                user_id=user_id,
                skill_tag=tag,
                avg_score=score,
                last_score=score,
                best_score=score,
                attempt_count=1,
                trend="stable"
            )
            db.session.add(progress)
        else:
            old_avg = progress.avg_score
            new_count = progress.attempt_count + 1
            # Rolling average
            new_avg = ((old_avg * progress.attempt_count) + score) / new_count
            
            progress.avg_score = round(new_avg, 1)
            progress.last_score = score
            progress.best_score = max(progress.best_score, score)
            progress.attempt_count = new_count
            progress.updated_at = datetime.datetime.utcnow()
            
            if score > old_avg + 5:
                progress.trend = "improving"
            elif score < old_avg - 5:
                progress.trend = "declining"
            else:
                progress.trend = "stable"
                
report_generator = ReportGenerator()
