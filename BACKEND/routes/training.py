import os
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime

from extensions import db
from models import TrainingSession, TrainingQuestion, SkillProgress
from services.question_bank_manager import question_bank_manager
from tasks.training_tasks import process_training_answer, generate_session_report_task

training_bp = Blueprint("training", __name__)

# ══════════════════════════════════════════════════════════════════
#  API 1: Start Training Session
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/start", methods=["POST"])
@jwt_required()
def start_training():
    user_id = get_jwt_identity()
    data = request.json or {}
    
    mode = data.get("training_mode", "domain")
    difficulty = data.get("difficulty", "medium")
    num_questions = int(data.get("num_questions", 5))
    feedback_style = data.get("feedback_style", "quick")
    job_role = data.get("job_role", "Software Engineer")
    resume_text = data.get("resume_text", "")

    try:
        # Create Session
        session = TrainingSession(
            user_id=user_id,
            training_mode=mode,
            difficulty=difficulty,
            num_questions=num_questions,
            feedback_style=feedback_style,
            job_role=job_role,
            resume_text=resume_text,
            status="active",
            current_q_index=0
        )
        db.session.add(session)
        db.session.flush() # get session.id
        
        # Generate Questions
        generated_qs = question_bank_manager.generate_questions(
            mode=mode,
            role=job_role,
            difficulty=difficulty,
            count=num_questions,
            resume_text=resume_text
        )
        
        for idx, q_data in enumerate(generated_qs):
            tq = TrainingQuestion(
                session_id=session.id,
                question_text=q_data["text"],
                question_type=q_data["type"],
                difficulty=difficulty, # Initial difficulty
                order_num=idx + 1,
                skill_tag=q_data["skill_tag"],
                status="pending"
            )
            db.session.add(tq)
            
        db.session.commit()
        
        return jsonify({
            "message": "Training session started",
            "session_id": session.id,
            "session": session.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        print(f"[Training API] Start session error: {e}")
        return jsonify({"error": str(e)}), 500


# ══════════════════════════════════════════════════════════════════
#  API 2: Get Question by Index
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/question/<int:q_index>", methods=["GET"])
@jwt_required()
def get_question(session_id, q_index):
    user_id = get_jwt_identity()
    session = TrainingSession.query.filter_by(id=session_id, user_id=user_id).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    question = TrainingQuestion.query.filter_by(
        session_id=session_id, 
        order_num=q_index + 1
    ).first()
    
    if not question:
        return jsonify({"error": "Question not found"}), 404
        
    return jsonify({
        "question": question.to_dict(),
        "total_questions": session.num_questions,
        "current_index": q_index
    }), 200


# ══════════════════════════════════════════════════════════════════
#  API 3: Submit Answer (Trigger Processing)
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/submit", methods=["POST"])
@jwt_required()
def submit_answer(session_id):
    user_id = get_jwt_identity()
    session = TrainingSession.query.filter_by(id=session_id, user_id=user_id).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    question_id = request.form.get("question_id")
    final_transcript = request.form.get("transcript", "")
    
    # Save Audio if present
    audio_path = None
    if "audio" in request.files:
        audio_file = request.files["audio"]
        if audio_file.filename != "":
            upload_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "training_audio")
            os.makedirs(upload_dir, exist_ok=True)
            filename = f"ts_{session_id}_q_{question_id}_{int(datetime.utcnow().timestamp())}.webm"
            audio_path = os.path.join(upload_dir, filename)
            audio_file.save(audio_path)
            
    question = TrainingQuestion.query.filter_by(id=question_id, session_id=session_id).first()
    if not question:
        return jsonify({"error": "Question not found"}), 404
        
    question.transcript = final_transcript
    question.audio_path = audio_path
    question.status = "answered"
    question.answered_at = datetime.utcnow()
    db.session.commit()
    
    # Trigger Celery Task
    process_training_answer.delay(question.id, audio_path, final_transcript)
    
    return jsonify({"message": "Answer submitted successfully", "status": "processing"}), 200


# ══════════════════════════════════════════════════════════════════
#  API 4: Get Feedback (Polling fallback)
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/feedback/<int:question_id>", methods=["GET"])
@jwt_required()
def get_feedback(session_id, question_id):
    user_id = get_jwt_identity()
    # verify ownership
    if not TrainingSession.query.filter_by(id=session_id, user_id=user_id).first():
        return jsonify({"error": "Unauthorized"}), 403
        
    question = TrainingQuestion.query.filter_by(id=question_id, session_id=session_id).first()
    if not question:
        return jsonify({"error": "Question not found"}), 404
        
    return jsonify({
        "status": question.status,
        "coach_feedback": question.coach_feedback,
        "fast_score": question.fast_score,
        "overall_score": question.overall_score
    }), 200


# ══════════════════════════════════════════════════════════════════
#  API 5: Next Question (Adaptive Logic happens here)
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/next", methods=["POST"])
@jwt_required()
def next_question(session_id):
    user_id = get_jwt_identity()
    session = TrainingSession.query.filter_by(id=session_id, user_id=user_id).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    if session.current_q_index + 1 >= session.num_questions:
        return jsonify({"message": "Session complete", "completed": True}), 200
        
    session.current_q_index += 1
    db.session.commit()
    
    # Adaptive logic to modify difficulty of next question goes here (Phase 3)
    
    return jsonify({
        "message": "Moved to next question",
        "current_index": session.current_q_index
    }), 200


# ══════════════════════════════════════════════════════════════════
#  API 6: Complete Session
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/complete", methods=["POST"])
@jwt_required()
def complete_session(session_id):
    user_id = get_jwt_identity()
    session = TrainingSession.query.filter_by(id=session_id, user_id=user_id).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    session.status = "completed"
    session.completed_at = datetime.utcnow()
    db.session.commit()
    
    # Trigger Report Generation Task
    generate_session_report_task.delay(session.id)
    
    return jsonify({"message": "Session completed", "status": "generating_report"}), 200


# ══════════════════════════════════════════════════════════════════
#  API 7: Get Report
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/<int:session_id>/report", methods=["GET"])
@jwt_required()
def get_report(session_id):
    user_id = get_jwt_identity()
    session = TrainingSession.query.filter_by(id=session_id, user_id=user_id).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    return jsonify({
        "session": session.to_dict(),
        "final_report": session.final_report,
        "questions": [q.to_dict() for q in session.questions]
    }), 200


# ══════════════════════════════════════════════════════════════════
#  API 8: History
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/history", methods=["GET"])
@jwt_required()
def training_history():
    user_id = get_jwt_identity()
    sessions = TrainingSession.query.filter_by(user_id=user_id).order_by(TrainingSession.created_at.desc()).all()
    return jsonify({"history": [s.to_dict() for s in sessions]}), 200


# ══════════════════════════════════════════════════════════════════
#  API 9: Progress Dashboard
# ══════════════════════════════════════════════════════════════════
@training_bp.route("/progress", methods=["GET"])
@jwt_required()
def training_progress():
    user_id = get_jwt_identity()
    skills = SkillProgress.query.filter_by(user_id=user_id).all()
    sessions = TrainingSession.query.filter_by(user_id=user_id, status="completed").order_by(TrainingSession.completed_at.asc()).all()
    
    # Calculate some aggregates
    total_sessions = len(sessions)
    avg_score = sum(s.overall_score or 0 for s in sessions) / total_sessions if total_sessions > 0 else 0
    
    # Trend line data
    trend_data = [{"date": s.completed_at.strftime("%Y-%m-%d"), "score": s.overall_score} for s in sessions]
    
    return jsonify({
        "skills": [s.to_dict() for s in skills],
        "aggregates": {
            "total_sessions": total_sessions,
            "average_score": round(avg_score, 1),
        },
        "trend": trend_data
    }), 200
