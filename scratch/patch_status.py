import os

code = '''
# ══════════════════════════════════════════════════════════════════
#  ROUTE: GET /api/mock/session-status/<session_id>
# ══════════════════════════════════════════════════════════════════
@mock_bp.route("/session-status/<session_id>", methods=["GET"])
@jwt_required()
def get_session_status(session_id):
    user_id = get_jwt_identity()
    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
        
    answered_count = AnswerAnalysis.query.filter_by(session_id=session.id).count()
    is_complete = answered_count >= session.num_questions
    
    return jsonify({
        "status": "completed" if is_complete else "processing",
        "progress": int((answered_count / session.num_questions) * 100) if session.num_questions else 100,
        "completed_count": answered_count,
        "total_questions": session.num_questions
    }), 200
'''

filepath = 'e:/MINI PROJECT/HIREIQ/BACKEND/routes/mock_interview.py'
with open(filepath, 'a', encoding='utf-8') as f:
    f.write(code)
