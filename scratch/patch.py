import os

filepath = 'e:/MINI PROJECT/HIREIQ/BACKEND/routes/mock_interview.py'
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
in_submit = False
first_time = True
for i, line in enumerate(lines):
    if line.startswith('@mock_bp.route("/submit-answer"'):
        in_submit = True
        
    if in_submit and line.startswith('@mock_bp.route("/task-status/'):
        in_submit = False
        
    if not in_submit:
        new_lines.append(line)
        
    if in_submit and first_time:
        first_time = False
        new_lines.append('''@mock_bp.route("/submit-answer", methods=["POST"])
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
    transcript = ""
    if audio_path and os.path.exists(audio_path):
        try:
            transcript = whisper_service.transcribe(wav_path or audio_path) or ""
        except:
            pass
            
    final_transcript = transcript or placeholder_transcript or "No audio detected."
    
    # 3. FAST PASS Voice Analysis
    voice_stats = None
    filler_stats = {"count": 0, "details": []}
    if wav_path and wav_path.endswith('.wav') and os.path.exists(wav_path):
        try:
            voice_stats = voice_processor.analyze_audio(wav_path, final_transcript)
            filler_stats = voice_processor.analyze_fillers(final_transcript)
            if voice_stats and voice_stats.get("duration", 0) > 0:
                words = len(final_transcript.split())
                voice_stats["pace_wpm"] = round((words / voice_stats["duration"]) * 60, 1)
        except:
            pass

    # 4. FAST PASS Semantic Scoring
    try:
        fast_score = gemini_service.fast_evaluate(question.question_text, final_transcript)
    except:
        fast_score = 65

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

    # 5. Adaptive Difficulty & Next Question (from Matrix)
    next_question_obj = None
    answered_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
    if answered_count + 1 < session.num_questions:
        try:
            diff_levels = ["easy", "medium", "hard"]
            curr_diff = question.difficulty.lower()
            if curr_diff not in diff_levels: curr_diff = "medium"
            curr_idx = diff_levels.index(curr_diff)
            
            next_diff = curr_diff
            if fast_score > 80 and curr_idx < 2:
                next_diff = diff_levels[curr_idx + 1]
            elif fast_score < 50 and curr_idx > 0:
                next_diff = diff_levels[curr_idx - 1]

            roadmap = session.improvement_roadmap or {}
            q_matrix = roadmap.get("question_matrix", {})
            pool = q_matrix.get(next_diff, [])
            
            next_q_text = pool.pop(0) if pool else "Can you elaborate on a related challenge you faced?"
            
            roadmap["question_matrix"] = q_matrix
            session.improvement_roadmap = roadmap

            new_list = list(session.questions)
            new_list.append(next_q_text)
            session.questions = new_list

            time_limit = 120 if next_diff == "easy" else 150 if next_diff == "medium" else 180
            new_q = InterviewQuestion(
                session_id=session.id,
                question_text=next_q_text,
                difficulty=next_diff.capitalize(),
                order_num=len(new_list),
                time_limit_secs=time_limit
            )
            db.session.add(new_q)
            db.session.flush()

            next_question_obj = {
                "id": new_q.id,
                "text": new_q.question_text,
                "order": new_q.order_num,
                "difficulty": new_q.difficulty,
                "time_limit": new_q.time_limit_secs
            }
        except Exception as matrix_err:
            print(f"[Fast-Pass] Matrix Error: {matrix_err}")
            pass
    
    db.session.commit()

    # 6. Dispatch DEEP PASS to Celery
    from tasks.interview_tasks import process_answer_deep_pass
    task_id = "sync-fallback"
    
    from flask import current_app
    celery_app = current_app.extensions.get("celery")
    
    if celery_app:
        try:
            celery_app.backend.client.ping()
            task = process_answer_deep_pass.delay(
                session_id=session.id,
                question_id=question.id,
                audio_path=wav_path or audio_path,
                final_transcript=final_transcript,
                voice_stats_json=voice_stats,
                filler_stats_json=filler_stats,
                fast_score=fast_score,
                cached_facial_data=facial_data
            )
            task_id = task.id
        except Exception as e:
            print(f"[Async] Celery dispatch failed {e}")

    # Fallback if Celery is not active: we must do the deep pass synchronously so the user doesn't hit errors later.
    if task_id == "sync-fallback":
        # Do deep pass in sync
        try:
            from tasks.interview_tasks import _sync_deep_pass
            _sync_deep_pass(session.id, question.id, wav_path or audio_path, final_transcript, voice_stats, filler_stats, fast_score, facial_data)
        except Exception as sync_e:
            print(f"[Sync Deep Pass] Failed: {sync_e}")

    fast_analysis = {
        "fast_score": fast_score,
        "pace_wpm": voice_stats.get("pace_wpm", 0) if voice_stats else 0,
        "pitch_avg": voice_stats.get("avg_pitch", 0) if voice_stats else 0,
        "energy_score": voice_stats.get("energy_score", 0) if voice_stats else 0,
        "fillers": filler_stats.get("count", 0) if filler_stats else 0,
        "dominant_emotion": dominant_emotion
    }

    return jsonify({
        "task_id": task_id,
        "question_id": question.id,
        "next_question": next_question_obj,
        "fast_analysis": fast_analysis,
        "message": "Fast pass completed!"
    }), 200

''')

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)
