from flask import Blueprint, jsonify, request
from services.roadmap_service import generate_ai_roadmap, get_fallback_roadmap

roadmap_bp = Blueprint("roadmap", __name__)

@roadmap_bp.route("/generate", methods=["POST"])
def generate_roadmap():
    """
    Advanced AI Career Advisor Generator.
    Accepts 10+ data points and returns a comprehensive career plan.
    """
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No input data provided"}), 400

        target_role = data.get("target_role", "Software Developer")
        current_skills = data.get("current_skills", [])
        
        # Log basics for debugging
        print(f"[Roadmap] Generating for: {target_role}, Skills: {current_skills}")

        try:
            # Attempt AI generation
            result = generate_ai_roadmap(data)
            return jsonify({"success": True, "data": result}), 200
        except Exception as ai_err:
            print(f"[Roadmap] AI Error: {ai_err}. Falling back to static data.")
            # Fallback on API failure
            fallback_data = get_fallback_roadmap(target_role, current_skills)
            return jsonify({
                "success": True, 
                "data": fallback_data,
                "note": "AI service temporarily unavailable. Using specialized career template."
            }), 200

    except Exception as e:
        print(f"[Roadmap] Route Error: {e}")
        return jsonify({"error": str(e)}), 500

@roadmap_bp.route("/goals", methods=["GET"])
def get_goals():
    """Return list of quick-select preset goals."""
    goals = [
        {"key": "full-stack", "label": "Full Stack Developer", "icon": "💻"},
        {"key": "data-science", "label": "Data Scientist", "icon": "📊"},
        {"key": "ui-ux", "label": "UI/UX Designer", "icon": "🎨"},
        {"key": "devops", "label": "DevOps Engineer", "icon": "☁️"},
        {"key": "cybersecurity", "label": "Cybersecurity Analyst", "icon": "🛡️"},
    ]
    return jsonify({"goals": goals}), 200
