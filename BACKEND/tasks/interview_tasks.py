# tasks/interview_tasks.py
# ════════════════════════════════════════════════════════════════
#  Phase 3 — Async Answer Processing Pipeline
#
#  Task: process_answer
#  ┌─ [1] Whisper STT  (heaviest — ~3-8s on CPU)
#  ├─ [2] Librosa Prosody  (requires WAV, ~1-2s)
#  ├─ [3] Filler Analysis  (in-process, ~0.1s)
#  ├─ [4] Gemini Semantic Eval  (network-bound, ~2-5s)
#  └─ [5] DB Write + Generate Next Question
#
#  Returns: full answer payload identical to old sync route
# ════════════════════════════════════════════════════════════════
import os
import traceback
from datetime import datetime
from celery_app import celery
from celery.utils.log import get_task_logger

logger = get_task_logger(__name__)

# ── Lazy imports (safe inside worker context) ─────────────────
def _get_services():
    """Import services after Flask app context is active."""
    from services.whisper_service import whisper_service
    from services.voice_processor import voice_processor
    from services.gemini_service import gemini_service
    from services.domain_interview_service import evaluate_domain_answer
    return whisper_service, voice_processor, gemini_service, evaluate_domain_answer

def _get_models():
    from extensions import db
    from models.mock_interview import (
        MockInterview, InterviewQuestion,
        VoiceAnalysis, FacialAnalysis, AnswerAnalysis, InterviewQuestion as IQ,
    )
    return db, MockInterview, InterviewQuestion, VoiceAnalysis, FacialAnalysis, AnswerAnalysis

def _convert_to_wav(audio_path: str) -> str | None:
    """Attempt ffmpeg conversion, return wav path or None."""
    try:
        import subprocess, shutil
        if not shutil.which("ffmpeg"):
            return None
        wav_path = audio_path.rsplit(".", 1)[0] + ".wav"
        result = subprocess.run(
            ["ffmpeg", "-y", "-i", audio_path, "-ac", "1", "-ar", "16000", wav_path],
            capture_output=True, timeout=30
        )
        return wav_path if result.returncode == 0 and os.path.exists(wav_path) else None
    except Exception as e:
        logger.warning(f"WAV conversion failed: {e}")
        return None


def _transcript_quality_score(text: str) -> float:
    if not text:
        return 0.0

    cleaned = " ".join(text.split()).strip()
    if not cleaned:
        return 0.0

    words = cleaned.split()
    alpha_chars = sum(ch.isalpha() for ch in cleaned)
    total_chars = max(len(cleaned), 1)
    unique_ratio = len(set(w.lower() for w in words)) / max(len(words), 1)
    alpha_ratio = alpha_chars / total_chars

    score = min(len(words), 40) * 1.5
    score += alpha_ratio * 35
    score += unique_ratio * 20

    if len(words) < 3:
        score -= 40
    if alpha_ratio < 0.55:
        score -= 20

    return round(score, 2)


def _choose_best_transcript(whisper_text: str, provided_text: str) -> tuple[str, str]:
    whisper_text = (whisper_text or "").strip()
    provided_text = (provided_text or "").strip()

    if not whisper_text and not provided_text:
        return "No audio detected.", "none"
    if whisper_text and not provided_text:
        return whisper_text, "whisper"
    if provided_text and not whisper_text:
        return provided_text, "browser"

    whisper_score = _transcript_quality_score(whisper_text)
    provided_score = _transcript_quality_score(provided_text)

    if provided_score >= whisper_score + 8:
        return provided_text, "browser"
    return whisper_text, "whisper"


def _has_meaningful_audio_signal(audio_path: str | None, voice_stats: dict | None = None) -> bool:
    duration = 0.0
    if voice_stats:
        try:
            duration = float(voice_stats.get("duration", 0) or 0)
        except (TypeError, ValueError):
            duration = 0.0

    size_bytes = 0
    if audio_path and os.path.exists(audio_path):
        try:
            size_bytes = os.path.getsize(audio_path)
        except OSError:
            size_bytes = 0

    return duration >= 1.25 or size_bytes >= 8 * 1024


def _build_insufficient_answer_analysis(reason: str, duration_secs: float = 0.0) -> dict:
    duration_note = f"Detected answer length: about {duration_secs:.1f}s." if duration_secs > 0 else "No usable answer audio was detected."

    if reason == "silent":
        return {
            "relevance": 5,
            "depth": 0,
            "communication": 5,
            "feedback": (
                "No meaningful spoken answer was detected, so this attempt is being scored as silence. "
                f"{duration_note} The evaluator cannot judge your actual knowledge until you provide a spoken response."
            ),
            "tips": [
                "Start speaking after the recording indicator appears",
                "Keep your microphone close and check browser mic permission",
                "Answer in full sentences instead of leaving the response blank",
            ],
            "hint": "A valid interview answer should clearly address the question in a complete spoken response.",
        }

    if reason == "too_short":
        return {
            "relevance": 0,
            "depth": 0,
            "communication": 0,
            "feedback": (
                "Your answer was under 8 seconds, so this attempt is being scored as invalid and returns zero. "
                f"{duration_note} Very short answers usually miss explanation, structure, and supporting detail."
            ),
            "tips": [
                "Speak for at least 8 seconds and explain your reasoning",
                "Include a definition, example, or outcome instead of a one-line reply",
                "Use a simple structure: answer -> explanation -> example",
            ],
            "hint": "A stronger answer should explain the concept, expand with details, and include at least one clear example or breakdown.",
        }

    return {
        "relevance": 15,
        "depth": 10,
        "communication": 20,
        "feedback": (
            "The response quality was too weak for reliable evaluation, so a low static score was assigned instead of a normal AI score. "
            f"{duration_note}"
        ),
        "tips": [
            "Speak clearly and avoid stopping immediately after starting",
            "Give a complete response, not just keywords",
            "Stay on the question and support your answer with at least one detail",
        ],
        "hint": "A complete spoken answer gives the evaluator enough content to judge relevance, depth, and communication.",
    }


@celery.task(bind=True, name="tasks.process_answer", max_retries=2, default_retry_delay=5)
def process_answer(
    self,
    session_id: int,
    question_id: int,
    audio_path: str | None,
    provided_transcript: str,
    cached_facial_data: dict,
):
    """
    Async task: full answer evaluation pipeline.

    Args:
        session_id: MockInterview.id
        question_id: InterviewQuestion.id
        audio_path: absolute path to saved .webm file (or None if no audio)
        provided_transcript: browser-side fallback transcript (may be empty)
        cached_facial_data: dict with avg_conf, avg_eye, avg_post, dominant_emotion

    Returns:
        dict matching the old sync /submit-answer response payload
    """
    # ── Update task state so frontend can show progress stages ──
    self.update_state(state="STARTED", meta={"stage": "Initialising pipeline…", "progress": 5})

    db, MockInterview, InterviewQuestion, VoiceAnalysis, FacialAnalysis, AnswerAnalysis = _get_models()
    whisper_service, voice_processor, gemini_service, evaluate_domain_answer = _get_services()

    try:
        session  = MockInterview.query.get(session_id)
        question = InterviewQuestion.query.get(question_id)

        if not session or not question:
            raise ValueError(f"Session {session_id} or Question {question_id} not found in DB")

        # ─────────────────────────────────────────────────────────
        #  STAGE 1 — WAV Conversion
        # ─────────────────────────────────────────────────────────
        wav_path = None
        if audio_path and os.path.exists(audio_path):
            self.update_state(state="STARTED", meta={"stage": "Converting audio…", "progress": 10})
            wav_converted = _convert_to_wav(audio_path)
            wav_path = wav_converted or audio_path   # fallback to .webm

        # ─────────────────────────────────────────────────────────
        #  STAGE 2 — Whisper STT
        # ─────────────────────────────────────────────────────────
        transcript = ""
        audio_for_whisper = wav_path or audio_path
        if audio_for_whisper and os.path.exists(audio_for_whisper):
            self.update_state(state="STARTED", meta={"stage": "Transcribing audio with Whisper…", "progress": 20})
            try:
                transcript = whisper_service.transcribe(audio_for_whisper) or ""
                logger.info(f"[Task] Whisper: {len(transcript.split())} words")
            except Exception as e:
                logger.warning(f"[Task] Whisper failed: {e}")

        final_transcript, transcript_source = _choose_best_transcript(
            transcript,
            provided_transcript,
        )
        logger.info(
            "[Task] Using %s transcript (whisper_score=%.1f, browser_score=%.1f)",
            transcript_source,
            _transcript_quality_score(transcript),
            _transcript_quality_score(provided_transcript),
        )

        # ─────────────────────────────────────────────────────────
        #  STAGE 3 — Librosa Prosody
        # ─────────────────────────────────────────────────────────
        voice_stats  = None
        filler_stats = {"count": 0, "details": []}
        wav_for_librosa = wav_path if wav_path and str(wav_path).endswith(".wav") else None

        if wav_for_librosa and os.path.exists(wav_for_librosa):
            self.update_state(state="STARTED", meta={"stage": "Analysing voice prosody…", "progress": 35})
            try:
                voice_stats = voice_processor.analyze_audio(wav_for_librosa, final_transcript)
            except Exception as e:
                logger.warning(f"[Task] Librosa failed: {e}")

        if final_transcript and final_transcript != "No audio detected.":
            try:
                filler_stats = voice_processor.analyze_fillers(final_transcript)
            except Exception as e:
                logger.warning(f"[Task] Filler analysis failed: {e}")

        # ─────────────────────────────────────────────────────────
        #  STAGE 4 — Gemini Semantic Evaluation
        # ─────────────────────────────────────────────────────────
        transcript_word_count = len(final_transcript.split()) if final_transcript not in ("No audio detected.", "") else 0
        meaningful_audio = _has_meaningful_audio_signal(wav_path or audio_path, voice_stats)
        detected_duration = float((voice_stats or {}).get("duration", 0) or 0)
        no_audio = transcript_word_count == 0 and not meaningful_audio
        too_short_answer = meaningful_audio and detected_duration > 0 and detected_duration < 8
        transcript_unclear = transcript_word_count < 3 and meaningful_audio and not too_short_answer
        if no_audio:
            ai_analysis = _build_insufficient_answer_analysis("silent", detected_duration)
        elif too_short_answer:
            ai_analysis = _build_insufficient_answer_analysis("too_short", detected_duration)
        elif transcript_unclear:
            ai_analysis = gemini_service._get_default_analysis()
            ai_analysis["feedback"] = (
                "We captured your answer audio, but the transcript was too incomplete for precise AI content scoring. "
                "Showing a fallback score instead of zero so the attempt is not treated as silence."
            )
            ai_analysis["tips"] = [
                "Speak a little slower and closer to the microphone",
                "Wait half a second after pressing record before you begin speaking",
                "Answer in complete sentences so transcription has more context",
            ]
            ai_analysis["hint"] = (
                "Clearer transcription will let the evaluator score relevance, depth, and communication more accurately."
            )
        else:
            self.update_state(state="STARTED", meta={"stage": "Gemini evaluating your answer…", "progress": 55})
            prompt = f"""
You are a strict mock interview evaluator. Score the candidate's answer **only** against the QUESTION below.

QUESTION:
\"\"\"{question.question_text}\"\"\"

CONTEXT:
- Role: {session.job_role}
- Difficulty: {session.difficulty}
- Resume: {(session.resume_text or "")[:800]}
- JD: {(session.job_description or "")[:800]}

SPOKEN ANSWER (transcript):
\"\"\"{final_transcript}\"\"\"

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

        eval_source = ai_analysis.pop("_evaluation_source", None)
        interview_mode = (session.improvement_roadmap or {}).get("interview_mode", "domain")
        if eval_source == "fallback" and interview_mode == "domain":
            dataset_analysis = evaluate_domain_answer(
                question.question_text,
                final_transcript,
                role=session.job_role,
                difficulty=question.difficulty or session.difficulty,
            )
            if dataset_analysis:
                ai_analysis = dataset_analysis
                ai_analysis.pop("_evaluation_source", None)

        # Scores
        _def = 0 if no_audio else 70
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
        #  STAGE 5 — DB Write
        # ─────────────────────────────────────────────────────────
        self.update_state(state="STARTED", meta={"stage": "Saving results…", "progress": 80})

        # Voice record
        voice_data = VoiceAnalysis(
            session_id       = session_id,
            question_id      = question_id,
            transcript_text  = final_transcript,
            pace_wpm         = voice_stats.get("pace_wpm", 0)      if voice_stats else 0,
            pitch_avg        = voice_stats.get("avg_pitch", 0)     if voice_stats else 0,
            energy_score     = voice_stats.get("energy_score", 0)  if voice_stats else 0,
            filler_word_count= filler_stats["count"],
            filler_words_detail=filler_stats["details"],
            clarity_score    = voice_stats.get("clarity_score", 0) if voice_stats else 0,
            audio_file_path  = wav_path or audio_path,
        )
        db.session.add(voice_data)

        # Facial record (from cached data passed by the route)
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

        # Answer record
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

        # ─────────────────────────────────────────────────────────
        #  STAGE 6 — Generate Next Question
        # ─────────────────────────────────────────────────────────
        self.update_state(state="STARTED", meta={"stage": "Generating next question…", "progress": 90})
        next_question_obj = None

        # Pull mode metadata stored during session start
        stored_meta   = session.improvement_roadmap or {}
        interview_mode   = stored_meta.get("interview_mode",   "domain")
        experience_level = stored_meta.get("experience_level", "mid")
        company_target   = stored_meta.get("company_target",   "FAANG")

        total_qs = session.num_questions
        answered_count = AnswerAnalysis.query.filter_by(session_id=session_id).count()

        if answered_count < total_qs:
            from routes.mock_interview import get_questions_for_session
            difficulty = session.difficulty

            if interview_mode == "hr":
                next_q_text = gemini_service.generate_mode_question(
                    session.job_role, difficulty, "hr", experience_level, company_target
                )
            elif interview_mode == "resume" and (session.resume_text or session.job_description):
                qs = gemini_service.generate_contextual_questions(
                    session.job_role, difficulty, 1, session.resume_text or "", session.job_description or ""
                )
                next_q_text = qs[0] if qs else f"What other relevant experience do you bring to the {session.job_role} role?"
            else:
                q_list = get_questions_for_session(session.job_role, difficulty, 1)
                next_q_text = q_list[0] if q_list else f"Describe a challenging project you worked on as a {session.job_role}."

            time_limit = (
                90  if interview_mode == "hr"
                else 120 if difficulty.lower() == "easy"
                else 150 if difficulty.lower() == "medium"
                else 180
            )
            next_q = InterviewQuestion(
                session_id      = session_id,
                question_text   = next_q_text,
                difficulty      = difficulty,
                order_num       = answered_count + 2,
                time_limit_secs = time_limit,
            )
            db.session.add(next_q)
            db.session.flush()
            next_question_obj = {
                "id":         next_q.id,
                "text":       next_q.question_text,
                "order":      next_q.order_num,
                "time_limit": next_q.time_limit_secs,
                "source": "domain_question_bank_with_answers" if interview_mode == "domain" else interview_mode,
            }

        db.session.commit()

        # Cleanup audio files
        for _path in set(filter(None, [audio_path, wav_path])):
            try:
                if _path and os.path.exists(_path):
                    os.remove(_path)
            except Exception:
                pass

        self.update_state(state="STARTED", meta={"stage": "Done!", "progress": 100})

        # ─────────────────────────────────────────────────────────
        #  RETURN — identical shape to old sync route
        # ─────────────────────────────────────────────────────────
        return {
            "question_id":   question_id,
            "next_question": next_question_obj,
            "voice": {
                "transcript":        voice_data.transcript_text,
                "pace_wpm":          voice_data.pace_wpm,
                "pitch_avg":         voice_data.pitch_avg,
                "energy_score":      voice_data.energy_score,
                "filler_word_count": voice_data.filler_word_count,
                "clarity_score":     voice_data.clarity_score,
            },
            "facial": {
                "dominant_emotion":  facial_data.dominant_emotion,
                "confidence_score":  facial_data.confidence_score,
                "eye_contact_score": facial_data.eye_contact_score,
                "posture_score":     facial_data.posture_score,
            },
            "answer": {
                "relevance_score":      answer_data.relevance_score,
                "depth_score":          answer_data.depth_score,
                "communication_score":  answer_data.communication_score,
                "overall_answer_score": answer_data.overall_answer_score,
                "ai_feedback":          answer_data.ai_feedback,
                "improvement_tips":     answer_data.improvement_tips,
                "ideal_answer_hint":    answer_data.ideal_answer_hint,
            },
        }

    except Exception as exc:
        logger.error(f"[process_answer] FAILED: {exc}\n{traceback.format_exc()}")
        # Celery retry (up to max_retries=2)
        try:
            raise self.retry(exc=exc, countdown=5)
        except self.MaxRetriesExceededError:
            # Return a safe error payload so frontend doesn't hang
            return {
                "error": str(exc),
                "question_id": question_id,
                "next_question": None,
                "voice":   {"transcript": "Processing failed.", "pace_wpm": 0, "pitch_avg": 0, "energy_score": 0, "filler_word_count": 0, "clarity_score": 0},
                "facial":  {"dominant_emotion": "neutral", "confidence_score": 0, "eye_contact_score": 0, "posture_score": 0},
                "answer":  {"relevance_score": 0, "depth_score": 0, "communication_score": 0, "overall_answer_score": 0,
                            "ai_feedback": f"⚠️ Evaluation failed after retries: {str(exc)}", "improvement_tips": [], "ideal_answer_hint": ""},
            }
