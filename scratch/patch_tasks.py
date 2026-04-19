import os
filepath = 'e:/MINI PROJECT/HIREIQ/BACKEND/tasks/interview_tasks.py'

new_code = '''# tasks/interview_tasks.py
# ════════════════════════════════════════════════════════════════
#  Phase 3 — Async Answer Processing Pipeline (DEEP PASS)
#
#  Task: process_answer_deep_pass
#  └─ [1] Gemini Semantic Eval  (network-bound, ~2-10s)
#  └─ [2] DB Write 
#
# ════════════════════════════════════════════════════════════════
import os
import traceback
from celery_app import celery
from celery.utils.log import get_task_logger

logger = get_task_logger(__name__)

def _get_services():
    from services.gemini_service import gemini_service
    from services.evaluator_service import evaluator_service
    return gemini_service, evaluator_service

def _get_models():
    from extensions import db
    from models.mock_interview import (
        MockInterview, InterviewQuestion,
        VoiceAnalysis, FacialAnalysis, AnswerAnalysis
    )
    return db, MockInterview, InterviewQuestion, VoiceAnalysis, FacialAnalysis, AnswerAnalysis

@celery.task(bind=True, name="tasks.process_answer_deep_pass", max_retries=2, default_retry_delay=5)
def process_answer_deep_pass(
    self,
    session_id: int,
    question_id: int,
    audio_path: str,
    final_transcript: str,
    voice_stats_json: dict,
    filler_stats_json: dict,
    fast_score: int,
    cached_facial_data: dict,
):
    self.update_state(state="STARTED", meta={"stage": "Deep evaluating your answer...", "progress": 20})

    db, MockInterview, InterviewQuestion, VoiceAnalysis, FacialAnalysis, AnswerAnalysis = _get_models()
    gemini_service, evaluator_service = _get_services()

    try:
        session  = MockInterview.query.get(session_id)
        question = InterviewQuestion.query.get(question_id)

        if not session or not question:
            raise ValueError(f"Session {session_id} or Question {question_id} not found in DB")

        # ─────────────────────────────────────────────────────────
        #  STAGE 1 — AI Evaluation (Deep Gemini)
        # ─────────────────────────────────────────────────────────
        no_audio = final_transcript in ("No audio detected.", "") or len(final_transcript.split()) < 3
        
        if no_audio:
            ai_analysis = {
                "relevance":      0,
                "depth":          0,
                "communication":  0,
                "feedback":       "⚠️ No significant speech detected. Please check your microphone and try again.",
                "tips":           ["Speak louder or check mic input", "Ensure you address the question fully", "Try recording again"],
                "hint":           "A good answer should be at least 2-3 sentences long.",
            }
        else:
            self.update_state(state="STARTED", meta={"stage": "Generating hints and feedback...", "progress": 55})
            
            prompt = f"""
You are a strict mock interview evaluator. Score the candidate's answer **only** against the QUESTION below.

QUESTION:
\\\"\\\"\\\"{question.question_text}\\\"\\\"\\\"

CONTEXT:
- Role: {session.job_role}
- Difficulty: {session.difficulty}
- Resume: {(session.resume_text or "")[:800]}
- JD: {(session.job_description or "")[:800]}

SPOKEN ANSWER (transcript):
\\\"\\\"\\\"{final_transcript}\\\"\\\"\\\"

SCORING RUBRIC:
1) relevance (0-100): Did they answer this exact question?
2) depth (0-100): Specificity — examples, tradeoffs, steps, structured reasoning.
3) communication (0-100): Clarity and logical flow of the transcript.

OUTPUT (JSON only):
{{
  "relevance": <int>,
  "depth": <int>,
  "communication": <int>,
  "feedback": "<2-4 sentences>",
  "tips": ["<tip1>", "<tip2>", "<tip3>"],
  "hint": "<one sentence: what a strong answer would include>"
}}"""
            ai_analysis = gemini_service.analyze_answer(prompt)

        ai_analysis.pop("_evaluation_source", None)

        _def = 0 if no_audio else fast_score
        relevance_score  = ai_analysis.get("relevance",     _def)
        depth_score      = ai_analysis.get("depth",         _def)
        comm_score       = ai_analysis.get("communication", _def)
        if relevance_score is None: relevance_score = _def
        if depth_score     is None: depth_score     = _def
        if comm_score      is None: comm_score      = _def

        overall_score = round(
            relevance_score * 0.40 +
            depth_score     * 0.35 +
            comm_score      * 0.25,
            1,
        )

        # ─────────────────────────────────────────────────────────
        #  STAGE 2 — DB Write
        # ─────────────────────────────────────────────────────────
        self.update_state(state="STARTED", meta={"stage": "Saving final record...", "progress": 80})

        voice_stats = voice_stats_json or {}
        filler_stats = filler_stats_json or {"count": 0, "details": []}

        voice_data = VoiceAnalysis(
            session_id       = session_id,
            question_id      = question_id,
            transcript_text  = final_transcript,
            pace_wpm         = voice_stats.get("pace_wpm", 0),
            pitch_avg        = voice_stats.get("avg_pitch", 0),
            energy_score     = voice_stats.get("energy_score", 0),
            filler_word_count= filler_stats.get("count", 0),
            filler_words_detail=filler_stats.get("details", []),
            clarity_score    = voice_stats.get("clarity_score", 0),
            audio_file_path  = audio_path,
        )
        db.session.add(voice_data)

        facial_data = FacialAnalysis(
            session_id       = session_id,
            question_id      = question_id,
            dominant_emotion = cached_facial_data.get("dominant_emotion", "neutral"),
            confidence_score = cached_facial_data.get("avg_conf",  70.0),
            eye_contact_score= cached_facial_data.get("avg_eye",   75.0),
            posture_score    = cached_facial_data.get("avg_post",  80.0),
            emotion_timeline = [],
        )
        db.session.add(facial_data)

        answer_data = AnswerAnalysis(
            session_id           = session_id,
            question_id          = question_id,
            relevance_score      = relevance_score,
            depth_score          = depth_score,
            communication_score  = comm_score,
            overall_answer_score = overall_score,
            ai_feedback          = ai_analysis.get("feedback", "Analysis unavailable."),
            improvement_tips     = ai_analysis.get("tips", []),
            ideal_answer_hint    = ai_analysis.get("hint", ""),
        )
        db.session.add(answer_data)

        db.session.commit()

        # Cleanup audio files
        try:
            if audio_path and os.path.exists(audio_path):
                os.remove(audio_path)
        except Exception:
            pass

        self.update_state(state="STARTED", meta={"stage": "Done!", "progress": 100})

        return {
            "status": "success",
            "question_id": question_id,
            "overall": overall_score
        }

    except Exception as exc:
        logger.error(f"[process_answer] FAILED: {exc}\\n{traceback.format_exc()}")
        try:
            raise self.retry(exc=exc, countdown=5)
        except self.MaxRetriesExceededError:
            return {"error": str(exc)}

def _sync_deep_pass(session_id, question_id, audio_path, final_transcript, voice_stats_json, filler_stats_json, fast_score, cached_facial_data):
    """Fallback runner when celery is offline"""
    # Simply call the worker method directly in python
    # We must push an empty context if necessary, but app.py routes usually have context.
    # Celery tasks bind 'self' to first argument, so we pass None
    try:
        class DummyTask:
            def update_state(self, **kwargs): pass
            def retry(self, **kwargs): raise Exception("Retry not supported in sync mode")
            class MaxRetriesExceededError(Exception): pass
        
        process_answer_deep_pass(DummyTask(), session_id, question_id, audio_path, final_transcript, voice_stats_json, filler_stats_json, fast_score, cached_facial_data)
    except Exception as e:
        print(f"[Sync Deep Pass Error]: {e}")
'''
with open(filepath, 'w', encoding='utf-8') as f:
    f.write(new_code)
