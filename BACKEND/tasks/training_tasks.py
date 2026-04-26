import os
from celery_app import celery
from celery.utils.log import get_task_logger
from extensions import db, socketio
from models import TrainingSession, TrainingQuestion
from services.gemini_service import gemini_service
from services.groq_service import groq_service
from services.adaptive_engine import adaptive_engine
from services.report_generator import report_generator
from services.whisper_service import whisper_service

logger = get_task_logger(__name__)

@celery.task(bind=True, name="tasks.process_training_answer", max_retries=2, default_retry_delay=5)
def process_training_answer(self, question_id: int, audio_path: str, transcript: str):
    """
    Process a single answer in the AI Training Coach.
    """
    try:
        question = TrainingQuestion.query.get(question_id)
        if not question:
            logger.error(f"Question {question_id} not found")
            return {"error": "Question not found"}

        session = TrainingSession.query.get(question.session_id)
        if not session:
            logger.error(f"Session {question.session_id} not found")
            return {"error": "Session not found"}

        # 1. Transcribe if needed
        final_transcript = transcript
        if (not final_transcript or final_transcript == "[Processing...]") and audio_path and os.path.exists(audio_path):
            try:
                final_transcript = whisper_service.transcribe(audio_path)
                question.transcript = final_transcript
                db.session.commit()
            except Exception as e:
                logger.error(f"Transcription error: {e}")
                final_transcript = "Transcription failed."

        # Emit progress via WebSocket
        socketio.emit("training_progress", {
            "session_id": session.id,
            "question_id": question_id,
            "stage": "transcribed",
            "message": "Answer transcribed, generating feedback..."
        }, room=str(session.id)) # Might need to use namespace or just global broadcast if room is not joined

        # 2. Get Fast Score via Groq (or fallback)
        try:
            fast_score = groq_service.fast_evaluate(question.question_text, final_transcript)
        except:
            fast_score = 70
            
        question.fast_score = fast_score

        # 3. Get Detailed Coach Feedback via Gemini
        try:
            coach_feedback = gemini_service.generate_coach_feedback(
                question.question_text, 
                final_transcript, 
                session.training_mode
            )
        except Exception as e:
            logger.error(f"Coach feedback error: {e}")
            coach_feedback = {
                "relevance": 70, "clarity": 70, "structure": 70, 
                "confidence": 70, "correctness": 70,
                "strengths": ["Completed the answer"],
                "improvements": ["Try to elaborate more"],
                "sample_answer": "Model answer unavailable due to error."
            }

        question.coach_feedback = coach_feedback
        
        # Calculate overall score for this question (simple average of dimensions)
        dim_scores = [
            coach_feedback.get("relevance", 0),
            coach_feedback.get("clarity", 0),
            coach_feedback.get("structure", 0),
            coach_feedback.get("confidence", 0),
            coach_feedback.get("correctness", 0)
        ]
        overall_q_score = sum(dim_scores) / len(dim_scores)
        question.overall_score = round(overall_q_score, 1)

        db.session.commit()

        # 4. Run Adaptive Engine
        adaptive_engine.evaluate_and_adapt(session.id)

        # 5. Emit Final Feedback via WebSocket
        socketio.emit("training_feedback_ready", {
            "session_id": session.id,
            "question_id": question_id,
            "fast_score": fast_score,
            "overall_score": question.overall_score,
            "coach_feedback": coach_feedback
        })

        return {"status": "success", "question_id": question_id}

    except Exception as e:
        logger.error(f"Error in process_training_answer: {e}")
        return {"error": str(e)}

@celery.task(name="tasks.generate_session_report")
def generate_session_report_task(session_id: int):
    """
    Generate final session report.
    """
    try:
        report = report_generator.generate_session_report(session_id)
        
        # Emit completion
        socketio.emit("training_report_ready", {
            "session_id": session_id,
            "report": report
        })
        return {"status": "success", "session_id": session_id}
    except Exception as e:
        logger.error(f"Error generating report: {e}")
        return {"error": str(e)}
