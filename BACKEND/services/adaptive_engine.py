from models import TrainingSession, TrainingQuestion
from extensions import db
from services.gemini_service import gemini_service

class AdaptiveEngine:
    """Handles mid-session adaptive difficulty adjustments."""
    
    DIFFICULTIES = ["easy", "medium", "hard"]

    def __init__(self):
        # Trigger adaptation if rolling average of last N questions is very high/low
        self.window_size = 2
        self.upgrade_threshold = 80
        self.downgrade_threshold = 50

    def evaluate_and_adapt(self, session_id: int):
        """
        Evaluate the latest answers in the session and adjust the difficulty
        of upcoming questions.
        """
        session = TrainingSession.query.get(session_id)
        if not session or session.status != "active":
            return

        # Get answered questions sorted by order_num
        answered_qs = TrainingQuestion.query.filter_by(
            session_id=session_id, 
            status="answered"
        ).order_by(TrainingQuestion.order_num.desc()).limit(self.window_size).all()

        if len(answered_qs) < self.window_size:
            return # Not enough data yet

        # Calculate average score of the window
        scores = [q.overall_score for q in answered_qs if q.overall_score is not None]
        if len(scores) < self.window_size:
            return

        avg_score = sum(scores) / len(scores)
        current_diff = session.difficulty.lower()
        current_idx = self.DIFFICULTIES.index(current_diff) if current_diff in self.DIFFICULTIES else 1

        new_diff = current_diff

        if avg_score >= self.upgrade_threshold and current_idx < len(self.DIFFICULTIES) - 1:
            new_diff = self.DIFFICULTIES[current_idx + 1]
        elif avg_score <= self.downgrade_threshold and current_idx > 0:
            new_diff = self.DIFFICULTIES[current_idx - 1]

        if new_diff != current_diff:
            print(f"[AdaptiveEngine] Session {session_id} difficulty changing {current_diff} -> {new_diff}")
            session.difficulty = new_diff
            
            # Update upcoming questions
            upcoming_qs = TrainingQuestion.query.filter_by(
                session_id=session_id, 
                status="pending"
            ).all()

            for q in upcoming_qs:
                q.difficulty = new_diff
                # Optionally regenerate question text if we want true adaptation.
                # If we rely on QuestionBankManager, we could regenerate the text.
                # For Phase 3, we update the metadata. In Phase 4, we might regenerate text.
                # Actually, let's regenerate text via gemini if it's a domain or hr mode.
                # But to save time/tokens, we only change the difficulty metadata which signals to the user.
                # If it's a generated question, we should ideally generate a new one with the new difficulty.
                
                if q.question_type == "domain":
                    new_q_text = gemini_service.generate_mode_question(session.job_role, new_diff, "technical_hr")
                    q.question_text = new_q_text
                elif q.question_type == "hr":
                    new_q_text = gemini_service.generate_mode_question(session.job_role, new_diff, "behavioral")
                    q.question_text = new_q_text

            db.session.commit()

adaptive_engine = AdaptiveEngine()
