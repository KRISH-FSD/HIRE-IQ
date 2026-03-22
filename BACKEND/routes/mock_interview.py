# routes/mock_interview.py — Mock Interview API
# All routes are prefixed with /api/mock (registered in app.py)

from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db, socketio
from models import MockInterview, InterviewQuestion, FacialAnalysis, VoiceAnalysis, AnswerAnalysis
from datetime import datetime
import random
import os
import json
from services.voice_processor import voice_processor
from services.whisper_service import whisper_service
from services.gemini_service import gemini_service
from services.audio_converter import convert_to_wav

mock_bp = Blueprint("mock", __name__)


def log_step(step_name):
    """Utility for timestamped logging."""
    print(f"[{datetime.utcnow().strftime('%H:%M:%S')}] 🕒 {step_name}")


# ══════════════════════════════════════════════════════════════════
#  QUESTION BANK
# ══════════════════════════════════════════════════════════════════

QUESTION_BANK = {
    "Software Engineer": {
        "easy": [
            "Tell me about yourself and your background in software development.",
            "What programming languages are you most comfortable with?",
            "Describe a project you're proud of and your role in it.",
            "How do you approach debugging a difficult bug?",
            "What is the difference between a stack and a queue?",
            "Explain what REST APIs are and why they're used.",
            "How do you stay updated with new technologies?",
            "What is version control and why is it important?",
            "Describe your experience with databases.",
            "What does 'clean code' mean to you?",
        ],
        "medium": [
            "Explain the difference between SQL and NoSQL databases with use cases.",
            "How would you design a URL shortening service?",
            "Describe a time you had to optimize application performance.",
            "Explain microservices architecture and when you'd use it.",
            "How do you handle merge conflicts in a team environment?",
            "What is the CAP theorem? Explain with examples.",
            "Describe your approach to writing testable code.",
            "How would you implement authentication in a web application?",
            "Explain event-driven architecture.",
            "Walk me through how you'd conduct a code review.",
        ],
        "hard": [
            "Design a real-time chat system that supports millions of concurrent users.",
            "How would you implement a distributed cache with consistency guarantees?",
            "Explain how you'd build a CI/CD pipeline from scratch for a microservices app.",
            "Design a rate limiter that works across distributed servers.",
            "How would you handle database migrations with zero downtime?",
            "Explain the internals of how a garbage collector works.",
            "Design a notification system that handles email, SMS, and push notifications.",
            "How would you implement an eventually consistent system?",
            "Describe how you'd architect a multi-tenant SaaS platform.",
            "Design a system to detect and prevent fraud in real-time.",
        ],
    },
    "Data Scientist": {
        "easy": [
            "What is the difference between supervised and unsupervised learning?",
            "Explain what overfitting is and how to prevent it.",
            "What is the purpose of train-test splitting?",
            "Describe a data analysis project you've worked on.",
            "What tools do you use for data visualization?",
        ],
        "medium": [
            "Explain the bias-variance tradeoff.",
            "How would you handle imbalanced datasets?",
            "Describe your approach to feature engineering.",
            "Explain gradient descent and its variants.",
            "How do you evaluate the performance of a classification model?",
        ],
        "hard": [
            "Design an ML pipeline for real-time fraud detection.",
            "Explain transformer architecture and self-attention mechanism.",
            "How would you build a recommendation system at scale?",
            "Describe your approach to A/B testing with network effects.",
            "Explain how you'd deploy and monitor ML models in production.",
        ],
    },
    "Product Manager": {
        "easy": [
            "How do you prioritize features in a product roadmap?",
            "Describe a product you admire and explain why.",
            "How do you gather and incorporate user feedback?",
            "What metrics would you track for a social media app?",
            "How do you communicate product decisions to stakeholders?",
        ],
        "medium": [
            "You're the PM for Instagram. Stories engagement dropped 15%. What do you do?",
            "How would you approach launching a product in a new market?",
            "Describe how you'd run a product discovery process.",
            "How do you balance technical debt with new feature development?",
            "Walk me through how you'd define success metrics for a new feature.",
        ],
        "hard": [
            "Design a product strategy for entering the AI assistant market.",
            "How would you turn around a failing product with declining users?",
            "Describe your framework for making build vs buy decisions.",
            "How do you manage competing priorities from multiple stakeholders?",
            "Design a go-to-market strategy for a B2B SaaS product in healthcare.",
        ],
    },
    "DevOps Engineer": {
        "easy": [
            "What is CI/CD and why is it important?",
            "Explain containers vs virtual machines.",
            "What is Infrastructure as Code?",
            "Describe your experience with cloud platforms.",
            "What monitoring tools have you used?",
        ],
        "medium": [
            "How would you set up a Kubernetes cluster for a microservices app?",
            "Describe your approach to infrastructure security.",
            "How do you implement blue-green deployments?",
            "Explain service mesh architecture.",
            "How do you handle secrets management in production?",
        ],
        "hard": [
            "Design a multi-region, highly available infrastructure.",
            "How would you implement chaos engineering practices?",
            "Describe your approach to cost optimization on cloud platforms.",
            "Design a logging and observability stack for 100+ microservices.",
            "How do you handle disaster recovery across regions?",
        ],
    },
}

DEFAULT_QUESTIONS = {
    "easy": [
        "Tell me about yourself.",
        "Why are you interested in this role?",
        "What are your greatest strengths?",
        "Describe a challenge you overcame at work.",
        "Where do you see yourself in 5 years?",
    ],
    "medium": [
        "Tell me about a time you disagreed with your manager. How did you handle it?",
        "Describe a situation where you had to learn something new quickly.",
        "How do you handle tight deadlines with competing priorities?",
        "Give an example of when you showed leadership.",
        "Describe a failure and what you learned from it.",
    ],
    "hard": [
        "How would you handle a project that's significantly behind schedule?",
        "Describe a time you had to make a decision with incomplete information.",
        "How do you influence without authority?",
        "Tell me about a time you had to deliver bad news to a stakeholder.",
        "Describe your approach to strategic thinking in your role.",
    ],
}


def get_questions_for_session(job_role, difficulty, num_questions):
    """Select questions from the bank based on role and difficulty."""
    role_questions = QUESTION_BANK.get(job_role, {})
    difficulty_lower = difficulty.lower()
    pool = role_questions.get(
        difficulty_lower,
        DEFAULT_QUESTIONS.get(difficulty_lower, DEFAULT_QUESTIONS["medium"])
    )
    return random.sample(pool, min(num_questions, len(pool)))


# ══════════════════════════════════════════════════════════════════
#  ROUTE 1: POST /api/mock/start — Create new interview session
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/start", methods=["POST"])
@jwt_required()
def start_session():
    user_id = get_jwt_identity()
    data = request.json

    job_role       = data.get("role", "Software Engineer")
    difficulty     = data.get("difficulty", "Medium")
    num_questions  = data.get("num_questions", 5)
    feedback_style = data.get("feedback_style", "FAANG")

    try:
        # Generate the FIRST question dynamically using AI
        first_q_data = gemini_service.generate_question(job_role, difficulty, "General Introduction & Experience")
        first_q_text = first_q_data.get("text", f"Tell me about your experience as a {job_role}.")
        
        session = MockInterview(
            user_id=int(user_id),
            job_role=job_role,
            difficulty=difficulty,
            num_questions=num_questions,
            feedback_style=feedback_style,
            total_score=0,
            questions=[first_q_text], # Start with one question
            answers=[],
            feedback=[],
            status="in_progress",
            created_at=datetime.utcnow()
        )
        db.session.add(session)
        db.session.commit()

        # Save the first question record
        q = InterviewQuestion(
            session_id=session.id,
            question_text=first_q_text,
            difficulty=difficulty,
            order_num=1,
            time_limit_secs=(120 if difficulty.lower() == "easy"
                             else 150 if difficulty.lower() == "medium"
                             else 180)
        )
        db.session.add(q)
        db.session.commit()

        return jsonify({
            "session_id":     session.id,
            "job_role":       job_role,
            "difficulty":     difficulty,
            "feedback_style": feedback_style,
            "total_questions": num_questions,
            "questions": [
                {
                    "id":         q.id,
                    "text":       q.question_text,
                    "order":      q.order_num,
                    "time_limit": q.time_limit_secs,
                }
            ]
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to start session: {str(e)}"}), 500


# ══════════════════════════════════════════════════════════════════
#  ROUTE 2: POST /api/mock/submit-answer — Submit answer + analysis
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/submit-answer", methods=["POST"])
@jwt_required()
def submit_answer():
    user_id = get_jwt_identity()

    data = request.get_json(silent=True) or {}
    session_id  = request.form.get("session_id")  or data.get("session_id")
    question_id = request.form.get("question_id") or data.get("question_id")

    if not session_id or not question_id:
        return jsonify({"error": "session_id and question_id are required"}), 400

    # Verify ownership
    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404

    question = InterviewQuestion.query.filter_by(id=int(question_id), session_id=int(session_id)).first()
    if not question:
        return jsonify({"error": "Question not found"}), 404

    # Save audio file if provided
    audio_file = request.files.get("audio")
    audio_path = None
    wav_path = None
    if audio_file:
        upload_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "uploads", "audio")
        os.makedirs(upload_dir, exist_ok=True)
        # Save original .webm from browser
        timestamp = datetime.utcnow().strftime('%Y%m%d%H%M%S')
        audio_filename = f"session_{session_id}_q{question_id}_{timestamp}.webm"
        audio_path = os.path.join(upload_dir, audio_filename)
        audio_file.save(audio_path)
        saved_size = os.path.getsize(audio_path)
        print(f"[SubmitAnswer] 🎙️ Saved audio: {audio_filename} ({saved_size / 1024:.1f} KB)")

        if saved_size < 1000:
            print(f"[SubmitAnswer] ⚠️  Audio file too small ({saved_size} bytes) — likely empty recording. Skipping.")
            audio_path = None
        else:
            # Try to convert .webm → .wav for Librosa (needs WAV).
            # Whisper can read .webm directly, so we always have something to transcribe.
            converted = convert_to_wav(audio_path)
            if converted and os.path.exists(converted):
                wav_path = converted
                print(f"[SubmitAnswer] ✅ Audio converted to WAV: {os.path.basename(wav_path)}")
            else:
                # ffmpeg unavailable — Whisper can still read the .webm
                wav_path = audio_path  # Point at the .webm; Whisper handles it internally
                print(f"[SubmitAnswer] ⚠️  WAV conversion failed. Whisper will attempt .webm directly.")

    placeholder_transcript = (
        request.form.get("transcript", "")
        or data.get("transcript", "")
    )

    # ── REAL AI INTEGRATION: Whisper STT + Librosa Analysis ──────
    transcript = ""
    voice_stats = None
    filler_stats = {"count": 0, "details": []}

    audio_for_analysis = wav_path or audio_path  # use WAV if available, else original webm
    if audio_for_analysis and os.path.exists(audio_for_analysis):
        # 1. Speech-to-Text via Whisper
        try:
            log_step(f"Running Whisper transcription on {os.path.basename(audio_for_analysis)}")
            transcript = whisper_service.transcribe(audio_for_analysis) or ""
            print(f"[SubmitAnswer] 📝 Transcript ({len(transcript.split())} words): {transcript[:120]}...")
        except Exception as e:
            print(f"[SubmitAnswer] ❌ Whisper transcription failed: {str(e)}")
            transcript = ""

        # 2. Prosody Analysis — only works reliably on WAV
        wav_for_librosa = wav_path if (wav_path and wav_path.endswith('.wav')) else None
        if wav_for_librosa and os.path.exists(wav_for_librosa):
            try:
                log_step("Running Librosa audio analysis")
                voice_stats = voice_processor.analyze_audio(wav_for_librosa, transcript)
                if voice_stats:
                    print(f"[SubmitAnswer] ✅ Voice stats: pace={voice_stats.get('pace_wpm')} wpm, pitch={voice_stats.get('avg_pitch')} Hz")
                else:
                    print(f"[SubmitAnswer] ⚠️  Librosa analysis returned None (silent audio?)")
            except Exception as e:
                print(f"[SubmitAnswer] ❌ Librosa analysis failed: {str(e)}")
                voice_stats = None
        else:
            print(f"[SubmitAnswer] ⚠️  Skipping Librosa — no WAV file (ffmpeg not available). Install ffmpeg to enable prosody analysis.")

        # 3. Filler Word Analysis (requires transcript)
        try:
            if transcript:
                log_step("Running Filler analysis")
                filler_stats = voice_processor.analyze_fillers(transcript)
        except Exception as e:
            print(f"[SubmitAnswer] ❌ Filler analysis failed: {str(e)}")
            filler_stats = {"count": 0, "details": []}
    else:
        print(f"[SubmitAnswer] ⚠️  No audio file to process — skipping voice analysis.")

    # Fallback to provided transcript if Whisper fails or no audio
    final_transcript = transcript or placeholder_transcript or "No audio detected."

    voice_data = VoiceAnalysis(
        session_id=int(session_id),
        question_id=int(question_id),
        transcript_text=final_transcript,
        pace_wpm=voice_stats.get("pace_wpm", 0) if voice_stats else 0,
        pitch_avg=voice_stats.get("avg_pitch", 0) if voice_stats else 0,
        energy_score=voice_stats.get("energy_score", 0) if voice_stats else 0,
        filler_word_count=filler_stats["count"],
        filler_words_detail=filler_stats["details"],
        clarity_score=voice_stats.get("clarity_score", 0) if voice_stats else 0,
        audio_file_path=wav_path or audio_path,
    )
    db.session.add(voice_data)

    # ── Phase 4: AGGREGATE REAL FACIAL DATA ──────────────────
    # Pull from session_analytics_cache in extensions
    from extensions import session_analytics_cache
    
    session_id_int = int(session_id)
    cached_frames = session_analytics_cache.get(session_id_int, [])
    
    avg_conf = 70.0
    avg_eye  = 75.0
    avg_post = 80.0
    
    if cached_frames:
        avg_conf = sum(f["confidence"] for f in cached_frames) / len(cached_frames)
        avg_eye  = sum(f["eye_contact"] for f in cached_frames) / len(cached_frames)
        avg_post = sum(f["posture"] for f in cached_frames) / len(cached_frames)
        # Clear cache for this session after using it for the question to avoid duplicates 
        # (or keep it if you want session-wide, but question-specific is cleaner)
        session_analytics_cache[session_id_int] = []

    # ── Compute dominant emotion from FACIAL cache (not voice_stats) ────
    dominant_emotion_from_face = "neutral"
    if cached_frames:
        emotions = [f["emotion"] for f in cached_frames if f.get("emotion")]
        if emotions:
            dominant_emotion_from_face = max(set(emotions), key=emotions.count)

    facial_data = FacialAnalysis(
        session_id=session_id_int,
        question_id=int(question_id),
        dominant_emotion=dominant_emotion_from_face,
        confidence_score=round(avg_conf, 1),
        eye_contact_score=round(avg_eye, 1),
        posture_score=round(avg_post, 1),
        emotion_timeline=[],
    )
    db.session.add(facial_data)

    # 4. Semantic Analysis via LLM
    # Only call Gemini if we have a real transcript to analyze
    no_audio = final_transcript in ("No audio detected.", "") or len(final_transcript.split()) < 3

    try:
        if no_audio:
            # No meaningful transcript — skip AI call and use informative defaults
            print(f"[SubmitAnswer] ⚠️  Transcript missing or too short — skipping Gemini, using zero-scores.")
            ai_analysis = {
                "relevance": 0,
                "depth": 0,
                "communication": 0,
                "feedback": "⚠️ No significant speech detected. We couldn't analyze the content or quality of your answer. Please ensure your microphone is working and you speak clearly.",
                "tips": ["Speak louder or check mic input", "Ensure you address the question fully", "Try recording again"],
                "hint": "A good answer should be at least 2-3 sentences long."
            }
        else:
            prompt = f"""
You are a strict mock interview evaluator. Score the candidate's answer **only** against the QUESTION below — not generic interview advice.

QUESTION (this is what they must address):
\"\"\"{question.question_text}\"\"\"

CONTEXT:
- Role: {session.job_role}
- Difficulty: {session.difficulty}
- Transcript is from speech-to-text and may contain errors; judge intent and substance, but do not invent facts the candidate did not say.

SPOKEN ANSWER (transcript):
\"\"\"{final_transcript}\"\"\"

SCORING RUBRIC (apply strictly):
1) **relevance** (0-100): Did they answer *this* question? Penalize heavily if they talk about unrelated topics, answer a different question, ramble without addressing the prompt, or only repeat the question. High scores require clear alignment with what was asked.

2) **depth** (0-100): Specificity — examples, tradeoffs, steps, technologies, metrics, or structured reasoning (e.g. STAR). Penalize vague or purely generic answers with no detail.

3) **communication** (0-100): Clarity and structure of ideas **in the transcript** (logical flow, completeness). Do NOT confuse with microphone volume or voice pitch; those are measured separately.

OUTPUT REQUIREMENTS:
- "feedback": 2-4 sentences. If relevance is low, say explicitly what the question asked for and what was missing or off-topic.
- "tips": exactly 3 short bullet strings to improve *this* answer relative to the question.
- "hint": one concise sentence: what a strong answer to *this specific question* would include.
"""
            log_step(f"Requesting Gemini AI Analysis for Session {session_id}")
            ai_analysis = gemini_service.analyze_answer(prompt)

        eval_source = ai_analysis.pop("_evaluation_source", None)

        # Extract scores (use `is None` so a legitimate 0 is kept)
        _def_rel = 0 if no_audio else 70
        _def_dep = 0 if no_audio else 65
        _def_com = 0 if no_audio else 75
        relevance = (
            ai_analysis["relevance"]
            if "relevance" in ai_analysis and ai_analysis["relevance"] is not None
            else _def_rel
        )
        depth = (
            ai_analysis["depth"]
            if "depth" in ai_analysis and ai_analysis["depth"] is not None
            else _def_dep
        )
        communication = (
            ai_analysis["communication"]
            if "communication" in ai_analysis and ai_analysis["communication"] is not None
            else _def_com
        )

        if no_audio:
            ai_feedback = (
                "We could not get enough clear speech in the transcript (too short, unclear, or not captured). "
                "Speak closer to the mic, reduce background noise, and answer in full sentences."
            )
            tips = [
                "Check the browser mic permission and input level",
                "Record in a quiet space and wait for the recording indicator before speaking",
                "Finish with Stop only after you have completed your thought",
            ]
            hint = (
                "Once speech is recognized, scores will reflect how well your answer matches the question asked."
            )
        elif eval_source == "fallback":
            ai_feedback = ai_analysis.get("feedback") or (
                "AI scoring was unavailable. Placeholder scores are shown; your audio was still analyzed for voice metrics."
            )
            tips = ai_analysis.get("tips") or [
                "Check Gemini API quota in Google AI Studio",
                "Retry later if you see rate-limit (429) errors",
                "Voice analysis (pace, fillers) still used your recording",
            ]
            hint = ai_analysis.get("hint") or (
                "When the AI service responds, feedback will compare your answer directly to each question."
            )
        else:
            ai_feedback = ai_analysis.get("feedback") or (
                "Your answer was scored against the question for relevance, depth, and clarity of ideas."
            )
            tips = ai_analysis.get("tips") or [
                "Tie examples directly to what the question asked",
                "Add one concrete detail (metric, tool, or outcome) where possible",
                "Structure: claim → reasoning → example",
            ]
            hint = ai_analysis.get("hint") or (
                "Strong answers name specifics and directly address every part of the prompt."
            )

        print(f"✅ [SubmitAnswer] AI Analysis received. Relevance={relevance}, Depth={depth}, Comm={communication}")

    except Exception as e:
        print(f"❌ [SubmitAnswer] AI Analysis Failure: {str(e)}")
        # Ultimate fallback
        relevance = 65
        depth = 60
        communication = 70
        ai_feedback = "AI analysis is currently unavailable. Your answer has been saved."
        tips = ["Check your connection", "Try again later", "Ensure audio is clear"]
        hint = "Review common interview questions for this role."

    overall = round(relevance * 0.4 + depth * 0.3 + communication * 0.3, 1)

    answer_data = AnswerAnalysis(
        session_id=int(session_id),
        question_id=int(question_id),
        relevance_score=relevance,
        depth_score=depth,
        communication_score=communication,
        overall_answer_score=overall,
        ai_feedback=ai_feedback,
        improvement_tips=tips,
        ideal_answer_hint=hint,
    )
    db.session.add(answer_data)
    db.session.commit()

    # ── Adaptive Difficulty & Next Question Generation ──
    next_question_obj = None
    if len(session.questions) < session.num_questions:
        try:
            # Determine next difficulty based on current performance
            current_diff = session.difficulty
            diff_levels = ["Easy", "Medium", "Hard"]
            try:
                curr_diff_idx = diff_levels.index(current_diff)
            except ValueError:
                curr_diff_idx = 1 # Default to Medium
            
            next_diff = current_diff
            if overall > 80 and curr_diff_idx < 2:
                next_diff = diff_levels[curr_diff_idx + 1]
                print(f"🚀 [Adaptive] Performance high ({overall}). Scaling up to {next_diff}.")
            elif overall < 50 and curr_diff_idx > 0:
                next_diff = diff_levels[curr_diff_idx - 1]
                print(f"📉 [Adaptive] Performance low ({overall}). Scaling down to {next_diff}.")
            
            # Update session for the next turn
            session.difficulty = next_diff
            
            # Rotating topics for variety
            topics = ["Technical", "Behavioral", "Situational", "Problem Solving", "Collaboration"]
            topic = topics[len(session.questions) % len(topics)]
            
            # Generate next question via AI
            next_q_data = gemini_service.generate_question(session.job_role, next_diff, topic)
            next_q_text = next_q_data.get("text", "Describe a time you solved a complex technical problem.")
            
            # Update session questions list (JSON field)
            new_list = list(session.questions)
            new_list.append(next_q_text)
            session.questions = new_list
            
            # Save new question record to DB
            new_q = InterviewQuestion(
                session_id=session.id,
                question_text=next_q_text,
                difficulty=next_diff,
                order_num=len(new_list),
                time_limit_secs=(120 if next_diff == "Easy" else 150 if next_diff == "Medium" else 180)
            )
            db.session.add(new_q)
            db.session.commit()
            
            next_question_obj = {
                "id": new_q.id,
                "text": new_q.question_text,
                "order": new_q.order_num,
                "difficulty": next_diff,
                "time_limit": new_q.time_limit_secs
            }
        except Exception as adaptive_e:
            print(f"⚠️ [Adaptive] Question generation failed: {adaptive_e}")

    return jsonify({
        "question_id": int(question_id),
        "next_question": next_question_obj,
        "voice": {
            "transcript":       voice_data.transcript_text,
            "pace_wpm":         voice_data.pace_wpm,
            "pitch_avg":        voice_data.pitch_avg,
            "energy_score":     voice_data.energy_score,
            "filler_word_count": voice_data.filler_word_count,
            "clarity_score":    voice_data.clarity_score,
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
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 3: POST /api/mock/end-session — Finalize & compute scores
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/end-session", methods=["POST"])
@jwt_required()
def end_session():
    user_id = get_jwt_identity()
    data = request.json
    session_id = data.get("session_id")

    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
    if session.status == "completed":
        return jsonify({"error": "Session already completed"}), 400

    # ── Aggregate scores ──────────────────────────────────────
    answer_analyses = AnswerAnalysis.query.filter_by(session_id=int(session_id)).all()
    voice_analyses  = VoiceAnalysis.query.filter_by(session_id=int(session_id)).all()
    facial_analyses = FacialAnalysis.query.filter_by(session_id=int(session_id)).all()

    avg_answer_score = (
        sum(a.overall_answer_score or 0 for a in answer_analyses) / len(answer_analyses)
        if answer_analyses else 0
    )

    if voice_analyses:
        avg_clarity    = sum(v.clarity_score or 0 for v in voice_analyses) / len(voice_analyses)
        avg_pace       = sum(v.pace_wpm or 0 for v in voice_analyses) / len(voice_analyses)
        total_fillers  = sum(v.filler_word_count or 0 for v in voice_analyses)
    else:
        avg_clarity = avg_pace = total_fillers = 0

    if facial_analyses:
        avg_confidence  = sum(f.confidence_score or 0 for f in facial_analyses) / len(facial_analyses)
        avg_eye_contact = sum(f.eye_contact_score or 0 for f in facial_analyses) / len(facial_analyses)
    else:
        avg_confidence = avg_eye_contact = 0

    # Weighted total score
    total_score = round(
        avg_answer_score * 0.50 +
        avg_clarity      * 0.20 +
        avg_confidence   * 0.15 +
        avg_eye_contact  * 0.15,
        1
    )

    # ── Improvement roadmap (Claude generates in Phase 5) ─────
    roadmap = {
        "overall_verdict": (
            "Strong" if total_score >= 80
            else "Good" if total_score >= 65
            else "Needs Improvement"
        ),
        "strengths": [
            "Good answer structure and communication",
            "Maintained eye contact throughout",
        ],
        "areas_to_improve": [
            f"Reduce filler words — detected {total_fillers} total",
            "Provide more specific technical examples",
            "Work on maintaining consistent speech pace",
        ],
        "action_items": [
            "Practice the STAR method for behavioral questions",
            "Record yourself answering questions and review for filler words",
            "Research company-specific details before interviews",
        ],
    }

    # ── Update session ────────────────────────────────────────
    session.total_score = total_score
    session.status = "completed"
    session.improvement_roadmap = roadmap
    session.feedback = [
        {
            "question_id":  a.question_id,
            "overall_score": a.overall_answer_score,
            "feedback":     a.ai_feedback,
        }
        for a in answer_analyses
    ]
    db.session.commit()

    return jsonify({
        "session_id":  session.id,
        "total_score": total_score,
        "status":      "completed",
        "summary": {
            "avg_answer_score":  round(avg_answer_score, 1),
            "avg_clarity":       round(avg_clarity, 1),
            "avg_pace_wpm":      round(avg_pace, 1),
            "total_filler_words": total_fillers,
            "avg_confidence":    round(avg_confidence, 1),
            "avg_eye_contact":   round(avg_eye_contact, 1),
        },
        "roadmap": roadmap,
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 4: GET /api/mock/report/<id> — Full session report
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>", methods=["GET"])
@jwt_required()
def get_report(session_id):
    user_id = get_jwt_identity()

    session = MockInterview.query.filter_by(id=session_id, user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404

    questions       = InterviewQuestion.query.filter_by(session_id=session_id).order_by(InterviewQuestion.order_num).all()
    answer_map      = {a.question_id: a for a in AnswerAnalysis.query.filter_by(session_id=session_id).all()}
    voice_map       = {v.question_id: v for v in VoiceAnalysis.query.filter_by(session_id=session_id).all()}
    facial_map      = {f.question_id: f for f in FacialAnalysis.query.filter_by(session_id=session_id).all()}

    per_question = []
    for q in questions:
        q_data = {
            "question_id":   q.id,
            "question_text": q.question_text,
            "order":         q.order_num,
            "difficulty":    q.difficulty,
            "time_limit":    q.time_limit_secs,
        }

        aa = answer_map.get(q.id)
        if aa:
            q_data["answer"] = {
                "relevance_score":      aa.relevance_score,
                "depth_score":          aa.depth_score,
                "communication_score":  aa.communication_score,
                "overall_score":        aa.overall_answer_score,
                "ai_feedback":          aa.ai_feedback,
                "improvement_tips":     aa.improvement_tips,
                "ideal_answer_hint":    aa.ideal_answer_hint,
            }

        va = voice_map.get(q.id)
        if va:
            q_data["voice"] = {
                "transcript":        va.transcript_text,
                "pace_wpm":          va.pace_wpm,
                "pitch_avg":         va.pitch_avg,
                "energy_score":      va.energy_score,
                "filler_word_count": va.filler_word_count,
                "filler_words_detail": va.filler_words_detail,
                "clarity_score":     va.clarity_score,
            }

        fa = facial_map.get(q.id)
        if fa:
            q_data["facial"] = {
                "dominant_emotion":  fa.dominant_emotion,
                "confidence_score":  fa.confidence_score,
                "eye_contact_score": fa.eye_contact_score,
                "posture_score":     fa.posture_score,
                "emotion_timeline":  fa.emotion_timeline,
            }

        per_question.append(q_data)

    return jsonify({
        "session": {
            "id":                  session.id,
            "job_role":            session.job_role,
            "difficulty":          session.difficulty,
            "total_score":         session.total_score,
            "status":              session.status,
            "feedback_style":      session.feedback_style,
            "num_questions":       session.num_questions,
            "created_at":          session.created_at.isoformat() if session.created_at else None,
            "improvement_roadmap": session.improvement_roadmap,
        },
        "questions": per_question,
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 5: GET /api/mock/history — User's past sessions
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/history", methods=["GET"])
@jwt_required()
def get_history():
    user_id = get_jwt_identity()
    sessions = MockInterview.query \
        .filter_by(user_id=int(user_id)) \
        .order_by(MockInterview.created_at.desc()) \
        .all()

    return jsonify({
        "sessions": [
            {
                "id":             s.id,
                "job_role":       s.job_role,
                "difficulty":     s.difficulty,
                "total_score":    s.total_score,
                "status":         s.status,
                "num_questions":  s.num_questions,
                "feedback_style": s.feedback_style,
                "created_at":     s.created_at.isoformat() if s.created_at else None,
                "verdict":        (s.improvement_roadmap or {}).get("overall_verdict", "Pending"),
            }
            for s in sessions
        ]
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 6: GET /api/mock/report/<id>/pdf — PDF download (Phase 5)
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>/pdf", methods=["GET"])
@jwt_required()
def download_pdf(session_id):
    user_id = get_jwt_identity()

    session = MockInterview.query.filter_by(id=session_id, user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404

    return jsonify({
        "message":    "PDF generation will be available in Phase 5.",
        "session_id": session_id,
        "status":     "coming_soon",
    }), 200


# ══════════════════════════════════════════════════════════════════
#  ROUTE 7: POST /api/mock/analyze-face — Facial emotion analysis
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/analyze-face", methods=["POST"])
@jwt_required(optional=True)
def analyze_face():
    from services.facial_analyzer import facial_analyzer

    data = request.json
    frame_base64 = data.get("frame")

    if not frame_base64:
        return jsonify({"error": "frame (base64) is required"}), 400

    result = facial_analyzer.analyze_frame(frame_base64)

    return jsonify({
        "emotion":         result.get("emotion", "neutral"),
        "raw_emotion":     result.get("raw_emotion", "neutral"),
        "confidence":      result.get("confidence", 50.0),
        "eye_contact":     result.get("eye_contact", 70.0),
        "looking_at_camera": result.get("looking_at_camera", True),
        "posture_score":   result.get("posture_score", 70.0),
        "emotion_scores":  result.get("emotion_scores", {}),
        "analysis_type":   result.get("analysis_type", "simulated"),
    })