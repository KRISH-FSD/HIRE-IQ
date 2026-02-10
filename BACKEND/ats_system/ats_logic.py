from rapidfuzz import fuzz
from .config import (
    SKILLS_BY_CATEGORY, SKILLS_LIST, CATEGORY_WEIGHTS,
    SKILL_MATCH_WEIGHT, SIMILARITY_WEIGHT, SECTION_BONUS_WEIGHT,
    FORMAT_QUALITY_WEIGHT, BASE_SCORE, FUZZY_MATCH_THRESHOLD
)
from .text_utils import normalize_skill


# ============================================================
# DYNAMIC SKILL EXTRACTION FROM ANY TEXT
# ============================================================

def extract_skills(text):
    """Extract skills from text using the categorized skills database."""
    if not text:
        return []

    text_lower = text.lower()
    found = set()

    for skill in SKILLS_LIST:
        if _skill_in_text(skill, text_lower):
            found.add(normalize_skill(skill))

    return list(found)


def extract_skills_by_category(text):
    """
    Extract skills grouped by category.
    Returns: {"programming_languages": ["python", "java"], "databases": ["sql"], ...}
    """
    if not text:
        return {}

    text_lower = text.lower()
    result = {}

    for category, skills in SKILLS_BY_CATEGORY.items():
        matched = []
        for skill in skills:
            if _skill_in_text(skill, text_lower):
                normalized = normalize_skill(skill)
                if normalized not in matched:
                    matched.append(normalized)
        if matched:
            result[category] = matched

    return result


def extract_jd_keywords(jd_text):
    """
    Dynamically extract keywords from Job Description.
    Combines skills database matching + custom keyword detection.
    """
    if not jd_text:
        return [], {}

    # 1. Extract known skills by category
    skills_by_cat = extract_skills_by_category(jd_text)

    # 2. Flat list of all found skills
    all_skills = []
    for cat_skills in skills_by_cat.values():
        all_skills.extend(cat_skills)

    return list(set(all_skills)), skills_by_cat


def _skill_in_text(skill, text):
    """Check if a skill exists in text with word boundary awareness."""
    import re
    # For short skills (1-2 chars like "r", "c"), need strict boundary
    if len(skill) <= 2:
        pattern = r'\b' + re.escape(skill) + r'\b'
        return bool(re.search(pattern, text))

    # For longer skills, simple substring is fine
    return skill in text


# ============================================================
# SIMILARITY CALCULATION
# ============================================================

def calculate_similarity(resume_text, jd_text):
    """Calculate text similarity using rapidfuzz."""
    if not resume_text or not jd_text:
        return 0.0
    return fuzz.token_set_ratio(resume_text, jd_text)


# ============================================================
# CATEGORY-WISE SKILL SCORE
# ============================================================

def calculate_category_skill_score(jd_skills_by_cat, resume_skills_by_cat):
    """
    Calculate weighted skill match score per category.
    Returns: (overall_score, category_details)
    """
    category_details = {}
    total_weighted_score = 0
    total_weight = 0

    for category, jd_skills in jd_skills_by_cat.items():
        resume_skills = resume_skills_by_cat.get(category, [])

        matched = [s for s in jd_skills if s in resume_skills]
        missing = [s for s in jd_skills if s not in resume_skills]

        if jd_skills:
            match_ratio = len(matched) / len(jd_skills)
        else:
            match_ratio = 0

        weight = CATEGORY_WEIGHTS.get(category, 5)
        total_weighted_score += match_ratio * weight
        total_weight += weight

        category_details[category] = {
            "matched": matched,
            "missing": missing,
            "match_ratio": round(match_ratio * 100, 1),
            "weight": weight
        }

    if total_weight > 0:
        overall = (total_weighted_score / total_weight) * 100
    else:
        overall = 0

    return round(overall, 2), category_details


# ============================================================
# ADVANCED ATS SCORE
# ============================================================

def calculate_ats_score(jd_skills, resume_skills, similarity,
                        jd_skills_by_cat=None, resume_skills_by_cat=None,
                        section_score=0):
    """
    Calculate comprehensive ATS score with multiple factors:
    - Skill match (category-weighted)
    - Content similarity
    - Section/formatting bonus
    """
    # 1. Skill match component
    if jd_skills_by_cat and resume_skills_by_cat:
        cat_score, _ = calculate_category_skill_score(
            jd_skills_by_cat, resume_skills_by_cat
        )
        skill_component = (cat_score / 100) * SKILL_MATCH_WEIGHT
    else:
        # Fallback to flat matching
        if jd_skills:
            matched = set(jd_skills) & set(resume_skills)
            match_ratio = len(matched) / len(jd_skills)
        else:
            match_ratio = 0
        skill_component = match_ratio * SKILL_MATCH_WEIGHT

    # 2. Similarity component
    similarity_component = (similarity / 100) * SIMILARITY_WEIGHT

    # 3. Section/formatting component
    section_component = (section_score / 100) * SECTION_BONUS_WEIGHT

    # 4. Format quality (basic — based on section score)
    format_component = (section_score / 100) * FORMAT_QUALITY_WEIGHT

    # Final score
    final = BASE_SCORE + skill_component + similarity_component + section_component + format_component

    return round(min(final, 100), 2)
