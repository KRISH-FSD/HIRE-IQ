from flask import Blueprint, jsonify, request
from services.roadmap_service import generate_ai_roadmap, get_fallback_roadmap
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, Roadmap
from datetime import datetime

roadmap_bp = Blueprint("roadmap", __name__)

@roadmap_bp.route("/generate", methods=["POST"])
@jwt_required()
def generate_roadmap():
    """
    Advanced AI Career Advisor Generator.
    Accepts 10+ data points and returns a comprehensive career plan.
    """
    user_id = get_jwt_identity()
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No input data provided"}), 400

        target_role = data.get("target_role", "Software Developer")
        current_skills = data.get("current_skills", [])
        
        # Attempt AI generation
        try:
            result = generate_ai_roadmap(data)
            
            # Save to Database
            new_roadmap = Roadmap(
                user_id=int(user_id),
                target_role=target_role,
                confidence_score=result.get("score", 70),
                market_demand=result.get("market_outlook", "Stable"),
                difficulty=result.get("difficulty", "Medium"),
                full_data=result,
                created_at=datetime.utcnow()
            )
            db.session.add(new_roadmap)
            db.session.commit()
            
            return jsonify({"success": True, "data": result, "id": new_roadmap.id}), 200
        except Exception as ai_err:
            import traceback
            error_msg = str(ai_err)
            print(f"[Roadmap] AI Error: {error_msg}")
            traceback.print_exc()
            
            # Fallback on API failure
            fallback_data = get_fallback_roadmap(target_role, current_skills)
            return jsonify({
                "success": True, 
                "data": fallback_data,
                "note": f"AI service error: {error_msg}. Using template fallback.",
                "is_fallback": True
            }), 200

    except Exception as e:
        print(f"[Roadmap] Route Error: {e}")
        return jsonify({"error": str(e)}), 500

@roadmap_bp.route("/history", methods=["GET"])
@jwt_required()
def get_history():
    """Return user's roadmap history."""
    user_id = get_jwt_identity()
    try:
        roadmaps = Roadmap.query.filter_by(user_id=int(user_id))\
                                .order_by(Roadmap.created_at.desc())\
                                .limit(10).all()
        return jsonify([
            {
                "id": r.id,
                "target_role": r.target_role,
                "confidence_score": r.confidence_score,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "difficulty": r.difficulty
            } for r in roadmaps
        ]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@roadmap_bp.route("/goals", methods=["GET"])
def get_goals():
    # ... (same as before)
    """Return list of quick-select preset goals."""
    goals = [
        {"key": "full-stack", "label": "Full Stack Developer", "icon": "💻"},
        {"key": "data-science", "label": "Data Scientist", "icon": "📊"},
        {"key": "ui-ux", "label": "UI/UX Designer", "icon": "🎨"},
        {"key": "devops", "label": "DevOps Engineer", "icon": "☁️"},
        {"key": "cybersecurity", "label": "Cybersecurity Analyst", "icon": "🛡️"},
    ]
    return jsonify({"goals": goals}), 200
