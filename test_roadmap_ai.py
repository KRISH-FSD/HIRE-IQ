import os
import sys

# Add the BACKEND directory to path so we can import services
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "BACKEND")))

from services.roadmap_service import generate_ai_roadmap

test_input = {
    "target_role": "AI Engineer",
    "current_skills": "Python, Basic Math",
    "experience_level": "Beginner",
    "timeline": "3 months",
    "weekly_hours": "20",
    "learning_style": "Visual",
    "target_industry": "SpaceTech",
    "expected_salary": "20 LPA",
    "work_type": "Remote",
    "tech_stack": "PyTorch, CUDA"
}

try:
    print("🚀 Testing AI Roadmap Generation...")
    result = generate_ai_roadmap(test_input)
    print("✅ SUCCESS!")
    print(f"Roadmap Title: {result['roadmap']['title']}")
    print(f"Confidence Score: {result['confidence_score']}")
except Exception as e:
    print(f"❌ FAILED: {e}")
    import traceback
    traceback.print_exc()
