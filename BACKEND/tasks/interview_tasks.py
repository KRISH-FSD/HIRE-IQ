# tasks/interview_tasks.py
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
        from services.whisper_service import whisper_service
        # ─────────────────────────────────────────────────────────
        #  STAGE -1 — ASYNC TRANSCRIPTION (For 250+ Users)
        # ─────────────────────────────────────────────────────────
        if (not final_transcript or final_transcript == "[Processing...]") and audio_path and os.path.exists(audio_path):
            self.update_state(state="STARTED", meta={"stage": "Converting audio to text...", "progress": 15})
            try:
                final_transcript = whisper_service.transcribe(audio_path)
                print(f"[Async Task] Transcription complete: {len(final_transcript.split())} words.")
                
                # Recalculate voice stats (Pace) now that we have a real transcript
                if voice_stats_json and voice_stats_json.get("duration", 0) > 0:
                    words = len(final_transcript.split())
                    voice_stats_json["pace_wpm"] = round((words / voice_stats_json["duration"]) * 60, 1)
                
                # Also update filler stats from the real transcript
                from services.voice_processor import voice_processor
                filler_stats_json = voice_processor.analyze_fillers(final_transcript)
            except Exception as e:
                print(f"[Async Task] Transcription error: {e}")
                final_transcript = "Audio processing error."

        session  = MockInterview.query.get(session_id)
        question = InterviewQuestion.query.get(question_id)

        if not session or not question:
            raise ValueError(f"Session {session_id} or Question {question_id} not found in DB")

        # ─────────────────────────────────────────────────────────
        #  STAGE 0 — FAST PASS (Groq-Powered Ultra High Speed)
        # ─────────────────────────────────────────────────────────
        self.update_state(state="STARTED", meta={"stage": "Crunching numbers and coaching insight...", "progress": 35})
        
        from concurrent.futures import ThreadPoolExecutor
        from services.groq_service import groq_service
        
        current_metrics = {
            "confidence": cached_facial_data.get("avg_conf", 70),
            "eye_contact": cached_facial_data.get("avg_eye", 75),
            "pace": voice_stats_json.get("pace_wpm", 0) if voice_stats_json else 0,
            "fillers": filler_stats_json.get("count", 0) if filler_stats_json else 0
        }

        # [NEW] Deterministic Static Scoring (Priority)
        static_analysis = None
        if question.bank_id:
            from services.scoring_engine import scoring_engine
            static_analysis = scoring_engine.evaluate_answer(question.bank_id, final_transcript)
        
        if static_analysis:
            fast_score = static_analysis["score"]
            print(f"[Async Task] 🎯 Deterministic Score Applied: {fast_score}")

        with ThreadPoolExecutor(max_workers=2) as executor:
            print("[Async Task] 🚀 Launching Parallel Groq Evaluators...")
            # If we have a static score, we still run feedback via Groq for variety,
            # but we use the static_score for the numerical value.
            future_score    = executor.submit(groq_service.fast_evaluate, question.question_text, final_transcript)
            future_feedback = executor.submit(groq_service.generate_fast_feedback, question.question_text, final_transcript, current_metrics)
            
            try:
                # If we have static analysis, it overrides LLM fast_score
                if static_analysis:
                    fast_score = static_analysis["score"]
                else:
                    fast_score = future_score.result(timeout=8)
                print(f"[Async Task] ✅ Final Fast Score: {fast_score}")
            except Exception as e:
                print(f"[Async Task] ⚠️ Groq Score failed: {e}. Falling back to Gemini.")
                if not static_analysis:
                    try:
                        fast_score = gemini_service.fast_evaluate(question.question_text, final_transcript)
                    except:
                        fast_score = 70
                
            try:
                fast_feedback_text = future_feedback.result(timeout=8)
                print(f"[Async Task] ✅ Groq Fast Feedback: {len(fast_feedback_text)} chars")
            except Exception as e:
                print(f"[Async Task] ⚠️ Groq Feedback failed: {e}. Falling back to Gemini.")
                try:
                    fast_feedback_text = gemini_service.generate_fast_feedback(question.question_text, final_transcript, current_metrics)
                except:
                    fast_feedback_text = "Analysis complete! Focus on clarity and maintaining a steady pace for your next response."

        # ─────────────────────────────────────────────────────────
        #  FINISH FAST PASS — Return to UI immediately!!
        # ─────────────────────────────────────────────────────────
        print("[Async Task] ✅ Fast Pass Complete. Returning to UI.")
        
        # Trigger the HEAVY evaluation as a SEPARATE task so we can finish this one NOW
        process_answer_ultra_deep_pass.delay(
            session_id=session_id,
            question_id=question_id,
            final_transcript=final_transcript,
            fast_score=fast_score,
            voice_stats_json=voice_stats_json,
            filler_stats_json=filler_stats_json,
            cached_facial_data=cached_facial_data,
            audio_path=audio_path
        )

        return {
            "status": "success",
            "question_id": question_id,
            "fast_analysis": {
                "transcript": final_transcript,
                "fast_score": fast_score,
                "fast_feedback": fast_feedback_text,
                "pace_wpm": voice_stats_json.get("pace_wpm", 0) if voice_stats_json else 0,
                "fillers": filler_stats_json.get("count", 0) if filler_stats_json else 0,
                "dominant_emotion": cached_facial_data.get("dominant_emotion", "neutral"),
                "facial": {
                    "confidence_score": cached_facial_data.get("avg_conf", 0),
                    "eye_contact_score": cached_facial_data.get("avg_eye", 0),
                    "posture_score": cached_facial_data.get("avg_post", 0)
                }
            }
        }

    except Exception as exc:
        print(f"[Async Task] ❌ CRITICAL ERROR: {exc}")
        traceback.print_exc()
        try:
            raise self.retry(exc=exc, countdown=5)
        except self.MaxRetriesExceededError:
            return {"error": str(exc)}

@celery.task(name="tasks.process_answer_ultra_deep_pass")
def process_answer_ultra_deep_pass(session_id, question_id, final_transcript, fast_score, voice_stats_json, filler_stats_json, cached_facial_data, audio_path):
    """
    HEAVY LIFTING: Runs the deep Gemini evaluation in the far background.
    Does not block the user's 'Fast' coaching feedback.
    """
    db, MockInterview, InterviewQuestion, VoiceAnalysis, FacialAnalysis, AnswerAnalysis = _get_models()
    gemini_service, evaluator_service = _get_services()
    
    try:
        session = MockInterview.query.get(session_id)
        question = InterviewQuestion.query.get(question_id)
        
        # [STAGE 1 — AI Evaluation (Deep Gemini)]
        static_analysis = None
        if question.bank_id:
            from services.scoring_engine import scoring_engine
            static_analysis = scoring_engine.evaluate_answer(question.bank_id, final_transcript)

        prompt = f"""
        Role: {session.job_role}
        Question: {question.question_text}
        Transcript: {final_transcript}
        Score this professionally including relevance, depth, and communication.
        """
        ai_analysis = gemini_service.analyze_answer(prompt)
        
        # If we have static analysis, let it influence or override parts of the deep scoring
        if static_analysis:
            relevance_score  = static_analysis["score"] # Use static score as the primary relevance indicator
            depth_score      = ai_analysis.get("depth", static_analysis["score"])
            comm_score       = ai_analysis.get("communication", static_analysis["score"])
            # Override hint with the static ideal answer
            from services.scoring_engine import scoring_engine
            bank_q = scoring_engine.questions_bank.get(question.bank_id, {})
            ideal_hint = bank_q.get("ideal_answer", ai_analysis.get("hint", ""))
        else:
            relevance_score  = ai_analysis.get("relevance", fast_score)
            depth_score      = ai_analysis.get("depth",     fast_score)
            comm_score       = ai_analysis.get("communication", fast_score)
            ideal_hint       = ai_analysis.get("hint", "")
        
        overall_score = round(relevance_score * 0.4 + depth_score * 0.4 + comm_score * 0.2, 1)

        # [STAGE 2 — DB Persistence]
        voice_stats = voice_stats_json or {}
        filler_stats = filler_stats_json or {"count": 0}

        # [Voice Analysis] - UPSERT
        v = VoiceAnalysis.query.filter_by(session_id=session_id, question_id=question_id).first()
        if not v:
            v = VoiceAnalysis(session_id=session_id, question_id=question_id)
            db.session.add(v)
        
        v.transcript_text=final_transcript
        v.pace_wpm=voice_stats.get("pace_wpm", 0)
        v.filler_word_count=filler_stats.get("count", 0)
        v.audio_file_path=audio_path

        # [Facial Analysis] - UPSERT
        f = FacialAnalysis.query.filter_by(session_id=session_id, question_id=question_id).first()
        if not f:
            f = FacialAnalysis(session_id=session_id, question_id=question_id)
            db.session.add(f)
            
        f.dominant_emotion=cached_facial_data.get("dominant_emotion", "neutral")
        f.confidence_score=cached_facial_data.get("avg_conf", 70)
        f.eye_contact_score=cached_facial_data.get("avg_eye", 75)
        f.posture_score=cached_facial_data.get("avg_post", 80)

        # [Answer Analysis] - UPSERT
        ans = AnswerAnalysis.query.filter_by(session_id=session_id, question_id=question_id).first()
        if not ans:
            ans = AnswerAnalysis(session_id=session_id, question_id=question_id)
            db.session.add(ans)
            
        ans.relevance_score=relevance_score
        ans.depth_score=depth_score
        ans.communication_score=comm_score
        ans.overall_answer_score=overall_score
        ans.ai_feedback=ai_analysis.get("feedback", "")
        ans.ideal_answer_hint=ideal_hint
        
        db.session.commit()
        print(f"[Ultra Deep] ✅ Background analysis saved for Q:{question_id}")
    except Exception as e:
        print(f"[Ultra Deep] ❌ Failed: {e}")

    except Exception as exc:
        logger.error(f"[process_answer] FAILED: {exc}\n{traceback.format_exc()}")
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
        
        return process_answer_deep_pass(
            DummyTask(),
            session_id,
            question_id,
            audio_path,
            final_transcript,
            voice_stats_json,
            filler_stats_json,
            fast_score,
            cached_facial_data,
        )
    except Exception as e:
        print(f"[Sync Deep Pass Error]: {e}")
        return None
