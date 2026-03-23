# services/roadmap_service.py — AI Career Advisor (Gemini 1.5 Flash)

import os
import json
import hashlib
from dotenv import load_dotenv

load_dotenv()

import google.generativeai as genai

# ── Configure Gemini ──────────────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY_ROADMAP", os.getenv("GEMINI_API_KEY", ""))
genai.configure(api_key=GEMINI_API_KEY)

# Simple persistent JSON cache
CACHE_FILE = os.path.join(os.path.dirname(__file__), 'roadmap_cache.json')
_cache = {}

if os.path.exists(CACHE_FILE):
    try:
        with open(CACHE_FILE, 'r') as f:
            _cache = json.load(f)
    except Exception:
        pass

def _save_cache():
    try:
        with open(CACHE_FILE, 'w') as f:
            json.dump(_cache, f)
    except Exception:
        pass

def _cache_key(data: dict) -> str:
    # Key entirely on context instead of all exact inputs for better caching efficiency
    return data.get('target_role', 'Software Developer').lower().replace(' ', '-')


SYSTEM_PROMPT = """You are an expert AI Career Advisor. Given user details, return a comprehensive career roadmap as **valid JSON only** (no markdown, no backticks, no extra text).

The JSON must follow this EXACT schema:

{
  "confidence_score": <integer 0-100>,
  "market_demand": "<High|Medium|Low>",
  "difficulty": "<Easy|Medium|Hard>",
  "estimated_salary_range": "<string e.g. 8-15 LPA>",
  "skill_gap": {
    "known_skills": ["skill1", "skill2"],
    "missing_skills": ["skill3", "skill4"],
    "known_percentage": <integer 0-100>,
    "missing_percentage": <integer 0-100>
  },
  "roadmap": {
    "title": "<Role> Roadmap",
    "duration": "<e.g. 6 months>",
    "phases": [
      {
        "id": <integer>,
        "title": "<Phase Title>",
        "duration": "<e.g. Month 1-2>",
        "color": "<hex color>",
        "icon": "<emoji>",
        "tasks": [
          {
            "title": "<Task>",
            "duration": "<e.g. 2 weeks>",
            "resource": "<Resource Name>",
            "resource_url": "<URL>",
            "difficulty": "<Easy|Medium|Hard>"
          }
        ]
      }
    ]
  },
  "weekly_plan": [
    {
      "week": <integer>,
      "focus": "<Topic>",
      "hours": <integer>,
      "tasks": ["task1", "task2"]
    }
  ],
  "recommended_resources": [
    {
      "name": "<Resource>",
      "type": "<Course|Book|Tutorial|Documentation>",
      "url": "<URL>",
      "free": <boolean>
    }
  ],
  "projects": [
    {
      "title": "<Project Name>",
      "description": "<1-2 sentence description>",
      "difficulty": "<Easy|Medium|Hard>",
      "tech_stack": ["tech1", "tech2"],
      "duration": "<e.g. 2 weeks>"
    }
  ]
}

RULES:
- Return ONLY the JSON object, nothing else.
- Generate 4-6 phases in the roadmap.
- Generate 4-8 weekly plan entries (scaled to the timeline).
- Generate 3-5 projects.
- Generate 4-8 recommended resources.
- Ensure known_percentage + missing_percentage = 100.
- Use real, valid URLs for resources when possible.
- Adapt the roadmap content based on experience level, weekly study time, learning style, target industry, and preferred tech stack.
- Phase colors should use these hex values in order: #6C63FF, #F59E0B, #10B981, #EF4444, #8B5CF6, #EC4899.
"""


def generate_ai_roadmap(user_input: dict) -> dict:
    """
    Call Gemini to generate a personalized career roadmap.
    Returns the parsed JSON or raises an exception.
    """
    # Check cache first
    key = _cache_key(user_input)
    if key in _cache:
        print(f"DEBUG: [RoadmapService] Cache hit for key {key}")
        return _cache[key]
    
    print(f"DEBUG: [RoadmapService] Cache miss. Calling Gemini API for role: {user_input.get('target_role')}")

    # Build the user prompt
    user_prompt = f"""Generate a comprehensive AI career roadmap for:

Target Role: {user_input.get('target_role', 'Software Developer')}
Current Skills: {user_input.get('current_skills', 'None specified')}
Experience Level: {user_input.get('experience_level', 'Beginner')}
Timeline: {user_input.get('timeline', '6 months')}
Weekly Study Time: {user_input.get('weekly_hours', '10')} hours/week
Learning Style: {user_input.get('learning_style', 'Project-Based')}
Target Industry: {user_input.get('target_industry', 'Tech')}
Expected Salary: {user_input.get('expected_salary', 'Not specified')}
Preferred Work Type: {user_input.get('work_type', 'Remote')}
Preferred Tech Stack: {user_input.get('tech_stack', 'Not specified')}
"""
    
    # Reload key and configure with explicit API version
    load_dotenv()
    current_key = os.getenv("GEMINI_API_KEY_ROADMAP", os.getenv("GEMINI_API_KEY", ""))
    genai.configure(api_key=current_key)

    # Dynamically find the best available model for this API key
    try:
        print("DEBUG: [RoadmapService] Dynamically discovering models...")
        all_models = [m.name for m in genai.list_models() if 'generateContent' in m.supported_generation_methods]
        
        # Filter and sort models: Priority to Flash (higher quota), then Pro, then others
        # We also remove the 'models/' prefix to avoid double-prefixing
        flash_models = sorted([m for m in all_models if "flash" in m.lower()], reverse=True)
        pro_models = sorted([m for m in all_models if "pro" in m.lower() and "flash" not in m.lower()], reverse=True)
        other_models = [m for m in all_models if m not in flash_models and m not in pro_models]
        
        trial_list = flash_models + pro_models + other_models
        print(f"DEBUG: [RoadmapService] Trial order: {trial_list}")
        
        if not trial_list:
            raise Exception("No generative models found for this API key.")
            
        response = None
        last_error = ""
        
        for model_name in trial_list:
            try:
                print(f"DEBUG: [RoadmapService] Attempting with: {model_name}")
                model = genai.GenerativeModel(model_name)
                full_prompt = f"{SYSTEM_PROMPT}\n\nUSER INPUT:\n{user_prompt}"
                
                response = model.generate_content(
                    full_prompt,
                    generation_config=genai.GenerationConfig(
                        temperature=0.7,
                        max_output_tokens=4092,
                    )
                )
                print(f"DEBUG: [RoadmapService] SUCCESS with {model_name}")
                break # Exit loop on success
            except Exception as e:
                last_error = str(e)
                print(f"⚠️ Model {model_name} failed (likely quota or 404): {last_error}")
                continue # Try next model
        
        if not response:
            raise Exception(f"All available models failed or exceeded quota. Last error: {last_error}")
            
    except Exception as e:
        print(f"❌ Roadmap Generation failed: {e}")
        raise e

    # Parse the response
    raw_text = response.text.strip()

    # Robust JSON extraction: Find the first '{' and last '}'
    try:
        import re
        # Try to find JSON block in the text
        match = re.search(r"(\{.*\})", raw_text, re.DOTALL)
        if match:
            json_text = match.group(1)
            result = json.loads(json_text)
        else:
            # Fallback to simple find
            start_idx = raw_text.find('{')
            end_idx = raw_text.rfind('}')
            if start_idx != -1 and end_idx != -1:
                json_text = raw_text[start_idx:end_idx + 1]
                result = json.loads(json_text)
            else:
                result = json.loads(raw_text)
    except Exception as parse_err:
        print(f"❌ JSON Parse Error: {parse_err}")
        print(f"--- RAW RESPONSE START ---\n{raw_text}\n--- RAW RESPONSE END ---")
        raise parse_err

    # Cache the result and save to disk
    _cache[key] = result
    _save_cache()
    return result


# ── Static Fallback Data ─────────────────────────────────────────

FALLBACK_ROADMAPS = {
    "full-stack": {
        "confidence_score": 85,
        "market_demand": "High",
        "difficulty": "Medium",
        "estimated_salary_range": "6-15 LPA",
        "skill_gap": {
            "known_skills": [],
            "missing_skills": ["React", "Node.js", "SQL", "Git", "REST APIs"],
            "known_percentage": 20,
            "missing_percentage": 80
        },
        "roadmap": {
            "title": "Full Stack Developer Roadmap",
            "duration": "8 months",
            "phases": [
                {
                    "id": 1, "title": "Foundations", "duration": "Month 1-2",
                    "color": "#6C63FF", "icon": "🧱",
                    "tasks": [
                        {"title": "HTML & CSS Basics", "duration": "2 weeks", "resource": "MDN Web Docs", "resource_url": "https://developer.mozilla.org", "difficulty": "Easy"},
                        {"title": "JavaScript Fundamentals", "duration": "3 weeks", "resource": "javascript.info", "resource_url": "https://javascript.info", "difficulty": "Medium"},
                        {"title": "Git & GitHub", "duration": "1 week", "resource": "GitHub Docs", "resource_url": "https://docs.github.com", "difficulty": "Easy"},
                    ],
                },
                {
                    "id": 2, "title": "Frontend", "duration": "Month 3-4",
                    "color": "#F59E0B", "icon": "🎨",
                    "tasks": [
                        {"title": "React Basics", "duration": "2 weeks", "resource": "React Docs", "resource_url": "https://react.dev", "difficulty": "Medium"},
                        {"title": "State Management", "duration": "1 week", "resource": "Redux Toolkit Docs", "resource_url": "https://redux-toolkit.js.org", "difficulty": "Medium"},
                        {"title": "REST API Integration", "duration": "1 week", "resource": "Axios Docs", "resource_url": "https://axios-http.com", "difficulty": "Easy"},
                        {"title": "Build 2 Projects", "duration": "2 weeks", "resource": "Personal Projects", "resource_url": "#", "difficulty": "Hard"},
                    ],
                },
                {
                    "id": 3, "title": "Backend", "duration": "Month 5-6",
                    "color": "#10B981", "icon": "⚙️",
                    "tasks": [
                        {"title": "Node.js / Python Flask", "duration": "2 weeks", "resource": "Flask Docs", "resource_url": "https://flask.palletsprojects.com", "difficulty": "Medium"},
                        {"title": "SQL & Database Design", "duration": "2 weeks", "resource": "SQLAlchemy Docs", "resource_url": "https://docs.sqlalchemy.org", "difficulty": "Medium"},
                        {"title": "Authentication (JWT)", "duration": "1 week", "resource": "JWT.io", "resource_url": "https://jwt.io", "difficulty": "Medium"},
                        {"title": "Build REST API", "duration": "1 week", "resource": "Personal Project", "resource_url": "#", "difficulty": "Hard"},
                    ],
                },
                {
                    "id": 4, "title": "Launch & Job Hunt", "duration": "Month 7-8",
                    "color": "#EF4444", "icon": "🚀",
                    "tasks": [
                        {"title": "Portfolio Website", "duration": "1 week", "resource": "Vercel", "resource_url": "https://vercel.com", "difficulty": "Easy"},
                        {"title": "Deploy Full Stack App", "duration": "1 week", "resource": "Railway", "resource_url": "https://railway.app", "difficulty": "Medium"},
                        {"title": "Resume & LinkedIn", "duration": "1 week", "resource": "Kickresume", "resource_url": "https://kickresume.com", "difficulty": "Easy"},
                        {"title": "Apply & Interview Prep", "duration": "5 weeks", "resource": "LeetCode", "resource_url": "https://leetcode.com", "difficulty": "Hard"},
                    ],
                },
            ],
        },
        "weekly_plan": [
            {"week": 1, "focus": "HTML & CSS", "hours": 10, "tasks": ["Learn HTML elements", "CSS Flexbox & Grid", "Build a simple landing page"]},
            {"week": 2, "focus": "JavaScript Basics", "hours": 10, "tasks": ["Variables, loops, functions", "DOM manipulation", "Build a calculator"]},
            {"week": 3, "focus": "Advanced JS", "hours": 10, "tasks": ["Promises & Async/Await", "Fetch API", "Build a weather app"]},
            {"week": 4, "focus": "React Intro", "hours": 10, "tasks": ["Components & JSX", "State & Props", "Build a to-do app"]},
        ],
        "recommended_resources": [
            {"name": "The Odin Project", "type": "Course", "url": "https://theodinproject.com", "free": True},
            {"name": "freeCodeCamp", "type": "Course", "url": "https://freecodecamp.org", "free": True},
            {"name": "MDN Web Docs", "type": "Documentation", "url": "https://developer.mozilla.org", "free": True},
            {"name": "JavaScript.info", "type": "Tutorial", "url": "https://javascript.info", "free": True},
        ],
        "projects": [
            {"title": "Portfolio Website", "description": "Build a personal portfolio with React and deploy it.", "difficulty": "Easy", "tech_stack": ["React", "CSS", "Vercel"], "duration": "1 week"},
            {"title": "Task Manager App", "description": "Full CRUD app with authentication and database.", "difficulty": "Medium", "tech_stack": ["React", "Flask", "SQLite"], "duration": "2 weeks"},
            {"title": "E-Commerce Store", "description": "Complete store with cart, payments, and admin panel.", "difficulty": "Hard", "tech_stack": ["React", "Node.js", "MongoDB", "Stripe"], "duration": "3 weeks"},
        ]
    },
    "data-science": {
        "confidence_score": 82,
        "market_demand": "High",
        "difficulty": "Hard",
        "estimated_salary_range": "8-20 LPA",
        "skill_gap": {
            "known_skills": [],
            "missing_skills": ["NumPy", "Pandas", "Scikit-learn", "TensorFlow", "Statistics"],
            "known_percentage": 15,
            "missing_percentage": 85
        },
        "roadmap": {
            "title": "Data Scientist Roadmap",
            "duration": "6 months",
            "phases": [
                {"id": 1, "title": "Python & Math", "duration": "Month 1-2", "color": "#6C63FF", "icon": "📐", "tasks": [
                    {"title": "Python Basics", "duration": "2 weeks", "resource": "Python.org", "resource_url": "https://python.org", "difficulty": "Easy"},
                    {"title": "NumPy & Pandas", "duration": "2 weeks", "resource": "Pandas Docs", "resource_url": "https://pandas.pydata.org", "difficulty": "Medium"},
                    {"title": "Linear Algebra", "duration": "2 weeks", "resource": "3Blue1Brown", "resource_url": "https://youtube.com/3blue1brown", "difficulty": "Hard"},
                ]},
                {"id": 2, "title": "Core ML", "duration": "Month 3-4", "color": "#F59E0B", "icon": "🤖", "tasks": [
                    {"title": "Supervised Learning", "duration": "2 weeks", "resource": "Scikit-learn", "resource_url": "https://scikit-learn.org", "difficulty": "Medium"},
                    {"title": "Unsupervised Learning", "duration": "1 week", "resource": "Coursera ML", "resource_url": "https://coursera.org", "difficulty": "Medium"},
                    {"title": "Kaggle Competitions", "duration": "3 weeks", "resource": "Kaggle", "resource_url": "https://kaggle.com", "difficulty": "Hard"},
                ]},
                {"id": 3, "title": "Deep Learning", "duration": "Month 5", "color": "#10B981", "icon": "🧠", "tasks": [
                    {"title": "Neural Networks", "duration": "2 weeks", "resource": "fast.ai", "resource_url": "https://fast.ai", "difficulty": "Hard"},
                    {"title": "TensorFlow / PyTorch", "duration": "2 weeks", "resource": "PyTorch Docs", "resource_url": "https://pytorch.org", "difficulty": "Hard"},
                ]},
                {"id": 4, "title": "Portfolio & Jobs", "duration": "Month 6", "color": "#EF4444", "icon": "💼", "tasks": [
                    {"title": "3 End-to-End Projects", "duration": "3 weeks", "resource": "GitHub", "resource_url": "https://github.com", "difficulty": "Hard"},
                    {"title": "Apply & Interviews", "duration": "1 week", "resource": "LinkedIn", "resource_url": "https://linkedin.com", "difficulty": "Medium"},
                ]},
            ],
        },
        "weekly_plan": [
            {"week": 1, "focus": "Python Fundamentals", "hours": 10, "tasks": ["Data types", "Control flow", "Functions & Classes"]},
            {"week": 2, "focus": "NumPy", "hours": 10, "tasks": ["Array operations", "Broadcasting", "Linear algebra with NumPy"]},
            {"week": 3, "focus": "Pandas", "hours": 10, "tasks": ["DataFrames", "Data cleaning", "Exploratory Data Analysis"]},
        ],
        "recommended_resources": [
            {"name": "Kaggle Learn", "type": "Course", "url": "https://kaggle.com/learn", "free": True},
            {"name": "fast.ai", "type": "Course", "url": "https://fast.ai", "free": True},
            {"name": "Hands-On ML Book", "type": "Book", "url": "https://www.oreilly.com/library/view/hands-on-machine-learning/9781492032632/", "free": False},
        ],
        "projects": [
            {"title": "Sentiment Analyzer", "description": "Analyze product reviews using NLP and classify sentiment.", "difficulty": "Medium", "tech_stack": ["Python", "NLTK", "Scikit-learn"], "duration": "2 weeks"},
            {"title": "Recommendation System", "description": "Build a movie recommendation engine using collaborative filtering.", "difficulty": "Hard", "tech_stack": ["Python", "Pandas", "Surprise"], "duration": "2 weeks"},
        ]
    },
    "ui-ux": {
        "confidence_score": 88,
        "market_demand": "Medium",
        "difficulty": "Easy",
        "estimated_salary_range": "5-12 LPA",
        "skill_gap": {
            "known_skills": [],
            "missing_skills": ["Figma", "User Research", "Wireframing", "Prototyping", "Design Systems"],
            "known_percentage": 10,
            "missing_percentage": 90
        },
        "roadmap": {
            "title": "UI/UX Designer Roadmap",
            "duration": "5 months",
            "phases": [
                {"id": 1, "title": "Design Basics", "duration": "Month 1", "color": "#6C63FF", "icon": "🎯", "tasks": [
                    {"title": "Design Principles", "duration": "1 week", "resource": "Refactoring UI", "resource_url": "https://refactoringui.com", "difficulty": "Easy"},
                    {"title": "Figma Basics", "duration": "2 weeks", "resource": "Figma Academy", "resource_url": "https://figma.com", "difficulty": "Easy"},
                    {"title": "Color & Typography", "duration": "1 week", "resource": "Google Fonts", "resource_url": "https://fonts.google.com", "difficulty": "Easy"},
                ]},
                {"id": 2, "title": "UX Research", "duration": "Month 2-3", "color": "#F59E0B", "icon": "🔍", "tasks": [
                    {"title": "User Personas", "duration": "1 week", "resource": "NN/g Articles", "resource_url": "https://nngroup.com", "difficulty": "Medium"},
                    {"title": "Wireframing", "duration": "2 weeks", "resource": "Figma", "resource_url": "https://figma.com", "difficulty": "Medium"},
                    {"title": "Usability Testing", "duration": "2 weeks", "resource": "Maze.co", "resource_url": "https://maze.co", "difficulty": "Medium"},
                ]},
                {"id": 3, "title": "UI Design", "duration": "Month 4", "color": "#10B981", "icon": "✨", "tasks": [
                    {"title": "Design Systems", "duration": "2 weeks", "resource": "Material Design", "resource_url": "https://m3.material.io", "difficulty": "Medium"},
                    {"title": "Prototyping", "duration": "2 weeks", "resource": "Figma Prototyping", "resource_url": "https://figma.com", "difficulty": "Medium"},
                ]},
                {"id": 4, "title": "Portfolio & Jobs", "duration": "Month 5", "color": "#EF4444", "icon": "🚀", "tasks": [
                    {"title": "3 Case Studies", "duration": "3 weeks", "resource": "Behance / Dribbble", "resource_url": "https://behance.net", "difficulty": "Hard"},
                    {"title": "Apply for Jobs", "duration": "1 week", "resource": "LinkedIn", "resource_url": "https://linkedin.com", "difficulty": "Easy"},
                ]},
            ],
        },
        "weekly_plan": [
            {"week": 1, "focus": "Design Fundamentals", "hours": 10, "tasks": ["Color theory", "Typography basics", "Layout principles"]},
            {"week": 2, "focus": "Figma Setup", "hours": 10, "tasks": ["Interface tour", "Shapes & components", "Auto layout"]},
        ],
        "recommended_resources": [
            {"name": "Figma Academy", "type": "Course", "url": "https://figma.com/resources/learn-design", "free": True},
            {"name": "Refactoring UI", "type": "Book", "url": "https://refactoringui.com", "free": False},
        ],
        "projects": [
            {"title": "Mobile App Redesign", "description": "Redesign an existing app with improved UX and modern UI.", "difficulty": "Medium", "tech_stack": ["Figma", "FigJam"], "duration": "2 weeks"},
            {"title": "Design System", "description": "Build a component library with tokens, patterns, and docs.", "difficulty": "Hard", "tech_stack": ["Figma", "Storybook"], "duration": "3 weeks"},
        ]
    }
}


def get_fallback_roadmap(target_role: str, current_skills: list = None) -> dict:
    """Return the closest static roadmap as a fallback."""
    role_lower = target_role.lower()

    if any(kw in role_lower for kw in ["full stack", "fullstack", "web", "frontend", "backend", "mern", "mean"]):
        result = FALLBACK_ROADMAPS["full-stack"]
    elif any(kw in role_lower for kw in ["data", "ml", "machine learning", "ai", "deep learning", "analyst"]):
        result = FALLBACK_ROADMAPS["data-science"]
    elif any(kw in role_lower for kw in ["ui", "ux", "design", "product design", "figma"]):
        result = FALLBACK_ROADMAPS["ui-ux"]
    else:
        result = FALLBACK_ROADMAPS["full-stack"]

    # Update known skills if provided
    if current_skills:
        result = json.loads(json.dumps(result))  # deep copy
        skills_list = [s.strip() for s in current_skills if s.strip()]
        known = [s for s in skills_list if s]
        all_missing = result["skill_gap"]["missing_skills"]

        # Use fuzzy matching if rapidfuzz is available
        try:
            from rapidfuzz import fuzz
            still_missing = []
            matched_known = list(known)
            for skill in all_missing:
                is_known = any(fuzz.ratio(skill.lower(), k.lower()) > 75 for k in known)
                if is_known:
                    matched_known.append(skill)
                else:
                    still_missing.append(skill)
            result["skill_gap"]["known_skills"] = matched_known
            result["skill_gap"]["missing_skills"] = still_missing
            total = len(matched_known) + len(still_missing)
            if total > 0:
                result["skill_gap"]["known_percentage"] = round(len(matched_known) / total * 100)
                result["skill_gap"]["missing_percentage"] = round(len(still_missing) / total * 100)
        except ImportError:
            result["skill_gap"]["known_skills"] = skills_list

    return result
