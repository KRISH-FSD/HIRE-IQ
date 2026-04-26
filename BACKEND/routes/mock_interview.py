# routes/mock_interview.py — Mock Interview API
# All routes are prefixed with /api/mock (registered in app.py)

from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db, socketio, limiter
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

def load_question_bank():
    try:
        # Priority: use the enriched bank with ideal answers and keywords
        bank_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "DATA", "enriched_question_bank.json")
        if os.path.exists(bank_path):
            with open(bank_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                # Organize by role and difficulty (Case-Insensitive)
                bank = {}
                for q in data:
                    role = q["role"].lower().strip()
                    diff = q["difficulty"].capitalize()
                    if role not in bank: bank[role] = {"Easy": [], "Medium": [], "Hard": []}
                    if diff not in bank[role]: bank[role][diff] = []
                    bank[role][diff].append(q)
                return bank
        
        # Fallback to the old simple bank
        old_bank_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "DATA", "question_bank.json")
        with open(old_bank_path, "r", encoding="utf-8") as f:
            old_data = json.load(f)
            # Normalize old bank too
            return {k.lower().strip(): v for k, v in old_data.items()}
    except Exception as e:
        print(f"⚠️ Failed to load question bank: {e}")
        return {}

QUESTION_BANK = load_question_bank()
# BUG-04 FIX: Warn operator immediately if question bank failed to load
if not QUESTION_BANK:
    print("🚨 [STARTUP] question_bank.json is EMPTY or MISSING. All sessions will use DEFAULT_QUESTIONS fallback!")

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
    # CASE-INSENSITIVE LOOKUP
    role_key = job_role.lower().strip()
    role_questions = QUESTION_BANK.get(role_key, {})
    pool = role_questions.get(difficulty.capitalize()) or role_questions.get(difficulty.lower())
    
    if pool:
        print(f"✅ [get_questions] Found {len(pool)} static questions for {job_role}")
    
    if not pool:
        print(f"⚠️ [get_questions] No static match for '{job_role}'. Using defaults.")
        # Use default questions but wrap them in objects for consistency
        raw_pool = DEFAULT_QUESTIONS.get(difficulty.lower(), DEFAULT_QUESTIONS["medium"])
        pool = [{"question": q, "id": f"default_{i}"} for i, q in enumerate(raw_pool)]

    sampled = random.sample(pool, min(num_questions, len(pool)))
    
    # Return objects with 'text' and 'bank_id'
    results = []
    for q in sampled:
        if isinstance(q, dict):
            results.append({
                "text": q.get("question") or q.get("text"),
                "bank_id": q.get("id")
            })
        else:
            results.append({"text": q, "bank_id": None})
    return results


# ══════════════════════════════════════════════════════════════════
#  ROUTE 1: POST /api/mock/start — Create new interview session
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/start", methods=["POST"])
@jwt_required()
def start_session():
    user_id = get_jwt_identity()

    if request.is_json:
        data = request.json
    else:
        data = request.form

    job_role        = data.get("role", "Software Engineer")
    difficulty      = data.get("difficulty", "Medium")
    num_questions   = int(data.get("num_questions", 5))
    feedback_style  = data.get("feedback_style", "FAANG")
    job_description = data.get("job_description", "")

    # Phase 2 — New fields
    interview_mode   = data.get("interview_mode", "domain")       # domain|resume|behavioral|hr|technical_hr
    experience_level = data.get("experience_level", "mid")        # fresher|mid|senior
    interview_round  = data.get("interview_round", "technical")   # screening|technical|system_design|final
    company_target   = data.get("company_target", "FAANG")        # FAANG|Startup|Product MNC|...

    # Dual-mode system: 'practice' (feedback per Q) | 'interview' (feedback at end)
    session_mode     = data.get("session_mode", "practice")

    resume_file = request.files.get("resume")
    resume_text = ""
    if resume_file:
        from ats_system.resume_parser import extract_resume_text
        resume_raw, _ = extract_resume_text(resume_file)
        if resume_raw:
            resume_text = resume_raw

    try:
        # ── Question generation routing by mode ──
        if interview_mode == "resume" and (resume_text or job_description):
            log_step(f"[Mode: resume] Generating contextual first question from Resume/JD")
            questions = gemini_service.generate_contextual_questions(
                job_role, difficulty, 1, resume_text, job_description
            )
            first_q_text = questions[0] if questions else f"Walk me through your resume and your experience relevant to a {job_role} role."

        elif interview_mode == "behavioral":
            log_step(f"[Mode: behavioral] Generating STAR behavioral question")
            first_q_text = gemini_service.generate_mode_question(
                job_role, difficulty, "behavioral", experience_level, company_target
            )

        elif interview_mode == "hr":
            log_step(f"[Mode: hr] Generating HR culture-fit question")
            first_q_text = gemini_service.generate_mode_question(
                job_role, difficulty, "hr", experience_level, company_target
            )

        elif interview_mode == "technical_hr":
            log_step(f"[Mode: technical_hr] Generating hybrid technical-HR question")
            first_q_text = gemini_service.generate_mode_question(
                job_role, difficulty, "technical_hr", experience_level, company_target
            )

        else:
            # domain mode — use static bank (save LLM quota!)
            q_list = get_questions_for_session(job_role, difficulty, 1)
            first_q_obj = q_list[0] if q_list else {"text": f"Tell me about your experience as a {job_role}.", "bank_id": None}
            first_q_text = first_q_obj["text"]
            first_q_bank_id = first_q_obj["bank_id"]

        # Pre-load a matrix of questions from the bank for 0-latency adaptive progression
        q_matrix = {
            "easy": get_questions_for_session(job_role, "easy", 10),
            "medium": get_questions_for_session(job_role, "medium", 10),
            "hard": get_questions_for_session(job_role, "hard", 10)
        }

        # Pre-generate keywords for the first question (Sync for now, but fast)
        from services.gemini_service import gemini_service
        first_q_keywords = gemini_service.generate_keywords(first_q_text)

        session = MockInterview(
            user_id=int(user_id),
            job_role=job_role,
            difficulty=difficulty,
            num_questions=num_questions,
            feedback_style=feedback_style,
            total_score=0,
            questions=[first_q_text],
            answers=[],
            feedback=[],
            status="in_progress",
            session_mode=session_mode,
            resume_text=resume_text,
            job_description=job_description,
            improvement_roadmap={
                "interview_mode":   interview_mode,
                "experience_level": experience_level,
                "interview_round":  interview_round,
                "company_target":   company_target,
                "question_matrix":  q_matrix,
            },
            created_at=datetime.utcnow()
        )

        db.session.add(session)
        db.session.commit()

        q = InterviewQuestion(
            session_id=session.id,
            question_text=first_q_text,
            difficulty=difficulty,
            order_num=1,
            suggested_keywords=first_q_keywords,
            bank_id=first_q_bank_id,
            time_limit_secs=(
                90  if interview_mode == "hr"
                else 120 if difficulty.lower() == "easy"
                else 150 if difficulty.lower() == "medium"
                else 180
            )
        )
        db.session.add(q)
        db.session.commit()

        return jsonify({
            "session_id":      session.id,
            "job_role":        job_role,
            "difficulty":      difficulty,
            "feedback_style":  feedback_style,
            "total_questions": num_questions,
            "interview_mode":  interview_mode,
            "session_mode":    session_mode,
            "experience_level": experience_level,
            "interview_round": interview_round,
            "company_target":  company_target,
            "questions": [
                {
                    "id":         q.id,
                    "text":       q.question_text,
                    "order":      q.order_num,
                    "time_limit": q.time_limit_secs,
                    "keywords":   q.suggested_keywords
                }
            ]
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to start session: {str(e)}\n"}), 500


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

    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404

    question = InterviewQuestion.query.filter_by(id=int(question_id), session_id=int(session_id)).first()
    if not question:
        return jsonify({"error": "Question not found"}), 404

    # 1. save audio
    audio_file = request.files.get("audio")
    audio_path = None
    wav_path = None
    if audio_file:
        upload_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "uploads", "audio")
        os.makedirs(upload_dir, exist_ok=True)
        ts = datetime.utcnow().strftime('%Y%m%d%H%M%S')
        fname = f"session_{session_id}_q{question_id}_{ts}.webm"
        audio_path = os.path.join(upload_dir, fname)
        audio_file.save(audio_path)
        if os.path.getsize(audio_path) < 1000:
            os.remove(audio_path)
            audio_path = None
        else:
            try:
                from services.audio_converter import convert_to_wav
                converted = convert_to_wav(audio_path)
                wav_path = converted if converted and os.path.exists(converted) else audio_path
            except:
                wav_path = audio_path

    placeholder_transcript = request.form.get("transcript", "") or data.get("transcript", "")
    
    # 2. FAST PASS Transcribe (Groq)
    # 3. TRANSCRIPTION OFF-LOADED TO CELERY FOR 250+ CONCURRENT USERS
    # For scalability, we no longer transcribe in the web server process.
    final_transcript = "[Processing...]"
    
    # 3. FAST PASS Voice Analysis
    voice_stats = None
    filler_stats = {"count": 0, "details": []}
    if wav_path and wav_path.endswith('.wav') and os.path.exists(wav_path):
        try:
            voice_stats = voice_processor.analyze_audio(wav_path, final_transcript)
            filler_stats = voice_processor.analyze_fillers(final_transcript)
            if voice_stats and voice_stats.get("duration", 0) > 0:
                # Pace calculation removed from fast-pass as transcript is pending transcription in Celery
                pass
        except:
            pass

    # Facial snapshot caching
    try:
        from extensions import session_analytics_cache
        session_id_int = int(session_id)
        cached_frames = session_analytics_cache.get(session_id_int, [])
        session_analytics_cache[session_id_int] = []
        
        dominant_emotion = "neutral"
        avg_conf = 70.0; avg_eye = 75.0; avg_post = 80.0
        if cached_frames:
            avg_conf = sum(f["confidence"] for f in cached_frames) / len(cached_frames)
            avg_eye  = sum(f["eye_contact"] for f in cached_frames) / len(cached_frames)
            avg_post = sum(f["posture"] for f in cached_frames) / len(cached_frames)
            emotions = [f["emotion"] for f in cached_frames if f.get("emotion")]
            if emotions:
                dominant_emotion = max(set(emotions), key=emotions.count)
    except:
        dominant_emotion = "neutral"
        avg_conf = 70.0; avg_eye = 75.0; avg_post = 80.0

    facial_data = {
        "dominant_emotion": dominant_emotion,
        "avg_conf": round(avg_conf, 1),
        "avg_eye": round(avg_eye, 1),
        "avg_post": round(avg_post, 1)
    }

    # Optimization for 500+ users:
    # 1. No synchronous LLM calls in this route.
    # 2. Local metrics only returned immediately.
    # 3. LLM-based 'fast_score' and 'fast_feedback' moved to Celery.
    
    # Adaptive Difficulty & Next Question (Heuristic-based fallback or pending if score missing)
    # For now, we use a neutral fallback or rely on the previous question's performance
    next_question_obj = None
    answered_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
    if answered_count + 1 < session.num_questions:
        try:
            diff_levels = ["easy", "medium", "hard"]
            curr_diff = question.difficulty.lower()
            if curr_diff not in diff_levels: curr_diff = "medium"
            
            # Use facial confidence as a proxy for adaptive decision
            next_diff = curr_diff
            if avg_conf > 85: next_diff = diff_levels[min(2, diff_levels.index(curr_diff) + 1)]
            elif avg_conf < 40: next_diff = diff_levels[max(0, diff_levels.index(curr_diff) - 1)]

            roadmap = session.improvement_roadmap or {}
            q_matrix = roadmap.get("question_matrix", {})
            pool = q_matrix.get(next_diff, [])
            next_q_obj = pool.pop(0) if pool else {"text": "Can you elaborate on a related challenge you faced?", "bank_id": None}
            if isinstance(next_q_obj, str):
                next_q_text = next_q_obj
                next_q_bank_id = None
            else:
                next_q_text = next_q_obj.get("text")
                next_q_bank_id = next_q_obj.get("bank_id")
            roadmap["question_matrix"] = q_matrix
            session.improvement_roadmap = roadmap

            new_list = list(session.questions)
            new_list.append(next_q_text)
            session.questions = new_list
            time_limit = 120 if next_diff == "easy" else 150 if next_diff == "medium" else 180
            
            # KEYWORDS
            from services.gemini_service import gemini_service
            next_q_keywords = gemini_service.generate_keywords(next_q_text)

            new_q = InterviewQuestion(
                session_id=session.id,
                question_text=next_q_text,
                difficulty=next_diff.capitalize(),
                order_num=len(new_list),
                suggested_keywords=next_q_keywords,
                bank_id=next_q_bank_id,
                time_limit_secs=time_limit
            )
            db.session.add(new_q)
            db.session.flush()

            next_question_obj = {
                "id": new_q.id,
                "text": new_q.question_text,
                "order": new_q.order_num,
                "difficulty": new_q.difficulty,
                "time_limit": new_q.time_limit_secs,
                "keywords": new_q.suggested_keywords
            }
        except Exception as matrix_err:
            print(f"[Scalability Pass] Matrix Error: {matrix_err}")
            pass
    
    db.session.commit()
    from flask import current_app
    celery_app = current_app.extensions.get("celery")
    if celery_app is None:
        return jsonify({"error": "Async pipeline not available"}), 503

    from celery.result import AsyncResult
    result = AsyncResult(task_id, app=celery_app)

    meta = result.info or {}
    if isinstance(meta, Exception):
        meta = {"error": str(meta)}

    return jsonify({
        "task_id":  task_id,
        "status":   result.state,             # PENDING|STARTED|SUCCESS|FAILURE
        "stage":    meta.get("stage", ""),    # Human-readable progress label
        "progress": meta.get("progress", 0),  # 0-100
        "ready":    result.ready(),
        "successful": result.successful() if result.ready() else False,
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 2c: GET /api/mock/task-result/<task_id> — Fetch Result
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/task-result/<task_id>", methods=["GET"])
@jwt_required()
def get_task_result(task_id):
    """
    Retrieve the completed task result once status == SUCCESS.
    Returns the identical payload shape as the old sync /submit-answer.
    """
    from flask import current_app
    celery_app = current_app.extensions.get("celery")
    if celery_app is None:
        return jsonify({"error": "Async pipeline not available"}), 503

    from celery.result import AsyncResult
    result = AsyncResult(task_id, app=celery_app)

    if not result.ready():
        return jsonify({"error": "Task not complete yet", "status": result.state}), 425

    if result.failed():
        return jsonify({"error": "Task failed", "detail": str(result.result)}), 500

    payload = result.get()
    # Mark task result consumed (free Redis memory immediately)
    result.forget()
    return jsonify(payload)



def finalize_session_analysis(session):
    """
    Helper to calculate final scores and generate roadmap.
    Used by end_session and get_report (for JIT finalization).
    """
    
    # ── Aggregate raw scores ─────
    answer_analyses = AnswerAnalysis.query.filter_by(session_id=session.id).all()
    voice_analyses  = VoiceAnalysis.query.filter_by(session_id=session.id).all()
    facial_analyses = FacialAnalysis.query.filter_by(session_id=session.id).all()

    if not answer_analyses:
        return None

    def safe_avg(items, fn):
        valid = [fn(x) for x in items if fn(x) is not None]
        return sum(valid) / len(valid) if valid else 0.0

    avg_relevance   = safe_avg(answer_analyses, lambda a: a.relevance_score)
    avg_depth       = safe_avg(answer_analyses, lambda a: a.depth_score)
    avg_comm        = safe_avg(answer_analyses, lambda a: a.communication_score)
    avg_ans_overall = safe_avg(answer_analyses, lambda a: a.overall_answer_score)

    avg_pace        = safe_avg(voice_analyses,  lambda v: v.pace_wpm)
    avg_clarity     = safe_avg(voice_analyses,  lambda v: v.clarity_score)
    total_fillers   = sum(v.filler_word_count or 0 for v in voice_analyses)
    n_voice         = len(voice_analyses) or 1
    avg_fillers_per_q = total_fillers / n_voice

    avg_confidence  = safe_avg(facial_analyses, lambda f: f.confidence_score)
    avg_eye_contact = safe_avg(facial_analyses, lambda f: f.eye_contact_score)
    avg_posture     = safe_avg(facial_analyses, lambda f: f.posture_score)

    # Pillar Scores
    pillar_content = round(avg_relevance * 0.60 + avg_depth * 0.40, 1)
    filler_penalty = min(20.0, max(0.0, (avg_fillers_per_q - 3) * 2))
    comm_from_voice  = max(0.0, avg_clarity - filler_penalty)
    pillar_comm    = round(comm_from_voice * 0.60 + avg_comm * 0.40, 1) if (comm_from_voice or avg_comm) else 0.0
    pillar_presence = round(avg_confidence * 0.50 + avg_eye_contact * 0.30 + avg_posture * 0.20, 1)
    
    if len(answer_analyses) >= 2:
        import statistics as _stats
        scores = [a.overall_answer_score or 0 for a in answer_analyses]
        pillar_consistency = round(max(0.0, 100.0 - _stats.stdev(scores) * 1.5), 1)
    else:
        pillar_consistency = 75.0

    if len(answer_analyses) >= 3:
        half = len(answer_analyses) // 2
        avg_first  = safe_avg(answer_analyses[:half],  lambda a: a.overall_answer_score)
        avg_second = safe_avg(answer_analyses[half:],  lambda a: a.overall_answer_score)
        pillar_trend = round(min(100.0, max(0.0, 60.0 + (avg_second - avg_first) * 2)), 1)
    else:
        pillar_trend = 65.0

    pillar_values = {
        "content_quality": pillar_content, "communication": pillar_comm,
        "presence": pillar_presence, "consistency": pillar_consistency,
        "improvement_trend": pillar_trend
    }
    
    total_score = round(
        pillar_content * 0.45 + pillar_comm * 0.25 + 
        pillar_presence * 0.15 + pillar_consistency * 0.10 + 
        pillar_trend * 0.05, 1
    )

    def to_grade(s):
        if s >= 90: return "A+"
        if s >= 80: return "A"
        if s >= 70: return "B+"
        if s >= 65: return "B"
        if s >= 50: return "C"
        return "D"

    overall_grade = to_grade(total_score)

    # Roadmap logic (condensed for brief response)
    strengths, areas, actions = [], [], []
    if pillar_content >= 75: strengths.append("Strong answer content")
    else: areas.append("Answer depth needs work"); actions.append("Prepare STAR stories")
    if pillar_comm >= 70: strengths.append("Clear communication")
    else: areas.append("Communication clarity issues"); actions.append("Record and review speech")
    
    roadmap = {
        "overall_verdict": "Excellent" if total_score >= 80 else "Strong" if total_score >= 70 else "Good" if total_score >= 60 else "Assessment Ready",
        "letter_grade": overall_grade,
        "strengths": strengths, "areas_to_improve": areas, "action_items": actions + ["Daily practice sessions"],
        "pillars": pillar_values,
        "score_breakdown": {
            "avg_relevance": round(avg_relevance, 1), "avg_depth": round(avg_depth, 1),
            "avg_comm": round(avg_comm, 1), "avg_clarity": round(avg_clarity, 1),
            "avg_confidence": round(avg_confidence, 1), "avg_eye_contact": round(avg_eye_contact, 1),
            "avg_posture": round(avg_posture, 1), "total_fillers": total_fillers, "avg_pace_wpm": round(avg_pace, 1)
        }
    }

    session.total_score = total_score
    session.status      = "completed"
    session.improvement_roadmap = roadmap
    session.feedback = [
        {"question_id": a.question_id, "overall_score": a.overall_answer_score, "feedback": a.ai_feedback, "grade": to_grade(a.overall_answer_score)}
        for a in answer_analyses
    ]
    db.session.commit()
    return roadmap


# ══════════════════════════════════════════════════════════════════
#  ROUTE 3: POST /api/mock/end-session — Finalize & compute scores
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/end-session", methods=["POST"])
@jwt_required()
def finalize_interview_session():
    user_id = get_jwt_identity()
    data = request.json
    session_id = data.get("session_id")

    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    if session.status == "completed":
        return jsonify({"status": "completed", "message": "Session already completed"}), 200

    # Ensure num_questions matches what was actually asked if they ended early
    if session.questions and len(session.questions) != session.num_questions:
        session.num_questions = len(session.questions)
        db.session.commit()

    # Move to 'analyzing' state — UI will poll until all deep analysis is done
    session.status = "analyzing"
    db.session.commit()

    # Try to finalize immediately if all tasks are already done
    answer_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
    if answer_count >= session.num_questions:
        finalize_session_analysis(session)

    return jsonify({
        "status":  session.status,
        "message": "Session marked for finalization. Deep analysis is finishing in the background."
    }), 200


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
        
    # JIT Finalization: If session is analyzing but all records are now back, finalize!
    if session.status != "completed":
        answer_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
        if answer_count >= session.num_questions and answer_count > 0:
            finalize_session_analysis(session)
        else:
            return jsonify({
                "status": "processing",
                "message": "AI is still analyzing your final answers. Please wait a moment.",
                "progress": round((answer_count / session.num_questions) * 100) if session.num_questions > 0 else 0
            }), 202 # Accepted (Processing)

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
            "letter_grade":        (session.improvement_roadmap or {}).get("letter_grade", "N/A"),
            "status":              session.status,
            "feedback_style":      session.feedback_style,
            "session_mode":        session.session_mode or "practice",
            "num_questions":       session.num_questions,
            "created_at":          session.created_at.isoformat() if session.created_at else None,
            "improvement_roadmap": session.improvement_roadmap,
            # Convenience flat fields for frontend (pulled from stored roadmap)
            "pillars":        (session.improvement_roadmap or {}).get("pillars", {}),
            "score_breakdown": (session.improvement_roadmap or {}).get("score_breakdown", {}),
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
#  ROUTE 7: GET /api/mock/report/<id>/hint — Generate model answer
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>/hint", methods=["GET"])
@jwt_required()
def get_hint(session_id):
    question_text = request.args.get("question_text")
    role          = request.args.get("role")
    difficulty    = request.args.get("difficulty")

    if not question_text:
        return jsonify({"error": "question_text is required"}), 400

    try:
        log_step(f"Generating model answer for question in Session {session_id}")
        hint_data = gemini_service.generate_hint(question_text, role, difficulty)
        return jsonify(hint_data), 200
    except Exception as e:
        print(f"❌ [GetHint] AI Generation Failure: {str(e)}")
        return jsonify({"hint": "Could not generate hint at this time. Focus on the core requirements of the role."}), 500


# ══════════════════════════════════════════════════════════════════
#  ROUTE 8: POST /api/mock/analyze-face — Facial emotion analysis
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
# ══════════════════════════════════════════════════════════════════
#  ROUTE: GET /api/mock/session-status/<session_id>
# ══════════════════════════════════════════════════════════════════
@mock_bp.route("/session-status/<session_id>", methods=["GET"])
@limiter.exempt
@jwt_required()
def get_session_status(session_id):
    user_id = get_jwt_identity()
    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    # If the session is explicitly marked as completed (e.g. End early), stop polling
    if session.status == "completed":
        return jsonify({"status": "completed", "progress": 100}), 200

    answered_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
    if answered_count + 1 < session.num_questions:
        try:
            diff_levels = ["easy", "medium", "hard"]
            curr_diff = question.difficulty.lower()
            if curr_diff not in diff_levels: curr_diff = "medium"
            
            # Use facial confidence as a proxy for adaptive decision
            next_diff = curr_diff
            if avg_conf > 85: next_diff = diff_levels[min(2, diff_levels.index(curr_diff) + 1)]
            elif avg_conf < 40: next_diff = diff_levels[max(0, diff_levels.index(curr_diff) - 1)]

            roadmap = session.improvement_roadmap or {}
            q_matrix = roadmap.get("question_matrix", {})
            pool = q_matrix.get(next_diff, [])
            next_q_obj = pool.pop(0) if pool else {"text": "Can you elaborate on a related challenge you faced?", "bank_id": None}
            if isinstance(next_q_obj, str):
                next_q_text = next_q_obj
                next_q_bank_id = None
            else:
                next_q_text = next_q_obj.get("text")
                next_q_bank_id = next_q_obj.get("bank_id")
            roadmap["question_matrix"] = q_matrix
            session.improvement_roadmap = roadmap

            new_list = list(session.questions)
            new_list.append(next_q_text)
            session.questions = new_list
            time_limit = 120 if next_diff == "easy" else 150 if next_diff == "medium" else 180
            
            # KEYWORDS
            from services.gemini_service import gemini_service
            next_q_keywords = gemini_service.generate_keywords(next_q_text)

            new_q = InterviewQuestion(
                session_id=session.id,
                question_text=next_q_text,
                difficulty=next_diff.capitalize(),
                order_num=len(new_list),
                suggested_keywords=next_q_keywords,
                bank_id=next_q_bank_id,
                time_limit_secs=time_limit
            )
            db.session.add(new_q)
            db.session.flush()

            next_question_obj = {
                "id": new_q.id,
                "text": new_q.question_text,
                "order": new_q.order_num,
                "difficulty": new_q.difficulty,
                "time_limit": new_q.time_limit_secs,
                "keywords": new_q.suggested_keywords
            }
        except Exception as matrix_err:
            print(f"[Scalability Pass] Matrix Error: {matrix_err}")
            pass
    
    db.session.commit()
    is_complete = answered_count >= session.num_questions
    
    return jsonify({
        "status": "completed" if is_complete else "processing",
        "progress": round((answered_count / session.num_questions) * 100) if session.num_questions > 0 else 0,
        "completed_count": answered_count,
        "total_questions": session.num_questions
    }), 200
