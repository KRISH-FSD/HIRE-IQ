# ats_system/ats_logic.py — Skill extraction, similarity & ATS scoring

from rapidfuzz import fuzz
from .config import (
    SKILLS_BY_CATEGORY, SKILLS_LIST, CATEGORY_WEIGHTS,
    SKILL_MATCH_WEIGHT, SIMILARITY_WEIGHT, SECTION_BONUS_WEIGHT,
    FORMAT_QUALITY_WEIGHT, BASE_SCORE, FUZZY_MATCH_THRESHOLD
)
from .text_utils import normalize_skill
import re


# ══════════════════════════════════════════════════════════════════
#  SKILL EXTRACTION
# ══════════════════════════════════════════════════════════════════

def extract_skills(text):
    """Extract all known skills from text (flat list)."""
    if not text:
        return []
    text_lower = text.lower()
    return list({normalize_skill(s) for s in SKILLS_LIST if _skill_in_text(s, text_lower)})


def extract_skills_by_category(text):
    """Extract skills grouped by category.
    Returns: {"programming_languages": ["python", "java"], ...}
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
    """Extract keywords from a Job Description.
    Returns: (flat_skills_list, skills_by_category_dict)
    """
    if not jd_text:
        return [], {}
    skills_by_cat = extract_skills_by_category(jd_text)
    all_skills = [s for cat_skills in skills_by_cat.values() for s in cat_skills]
    return list(set(all_skills)), skills_by_cat


def _skill_in_text(skill, text):
    """Check if a skill exists in text with word boundary awareness."""
    # Short skills (≤4 chars) need strict word-boundary matching to avoid
    # false positives (e.g. "go" in "algorithm", "git" in "digital")
    if len(skill) <= 4:
        return bool(re.search(r'\b' + re.escape(skill) + r'\b', text))
    return skill in text


# ══════════════════════════════════════════════════════════════════
#  SIMILARITY
# ══════════════════════════════════════════════════════════════════

def calculate_similarity(resume_text, jd_text):
    """Calculate text similarity using rapidfuzz token-set ratio."""
    if not resume_text or not jd_text:
        return 0.0
    return fuzz.token_set_ratio(resume_text, jd_text)


# ══════════════════════════════════════════════════════════════════
#  CATEGORY-WISE SKILL SCORE
# ══════════════════════════════════════════════════════════════════

def calculate_category_skill_score(jd_skills_by_cat, resume_skills_by_cat):
    """Calculate weighted skill match score per category.
    Returns: (overall_score, category_details_dict)
    """
    category_details = {}
    total_weighted_score = 0
    total_weight = 0

    for category, jd_skills in jd_skills_by_cat.items():
        resume_skills = resume_skills_by_cat.get(category, [])
        matched = [s for s in jd_skills if s in resume_skills]
        missing = [s for s in jd_skills if s not in resume_skills]
        match_ratio = len(matched) / len(jd_skills) if jd_skills else 0

        weight = CATEGORY_WEIGHTS.get(category, 5)
        total_weighted_score += match_ratio * weight
        total_weight += weight

        category_details[category] = {
            "matched":     matched,
            "missing":     missing,
            "match_ratio": round(match_ratio * 100, 1),
            "weight":      weight,
        }

    overall = (total_weighted_score / total_weight) * 100 if total_weight > 0 else 0
    return round(overall, 2), category_details


# ══════════════════════════════════════════════════════════════════
#  ATS SCORE (multi-factor)
# ══════════════════════════════════════════════════════════════════

def calculate_ats_score(jd_skills, resume_skills, similarity,
                        jd_skills_by_cat=None, resume_skills_by_cat=None,
                        section_score=0):
    """Calculate comprehensive ATS score combining skill match, similarity, and formatting."""

    # 1. Skill match component
    if jd_skills_by_cat and resume_skills_by_cat:
        cat_score, _ = calculate_category_skill_score(jd_skills_by_cat, resume_skills_by_cat)
        skill_component = (cat_score / 100) * SKILL_MATCH_WEIGHT
    else:
        match_ratio = len(set(jd_skills) & set(resume_skills)) / len(jd_skills) if jd_skills else 0
        skill_component = match_ratio * SKILL_MATCH_WEIGHT

    # 2. Similarity component
    similarity_component = (similarity / 100) * SIMILARITY_WEIGHT

    # 3. Section/formatting components
    section_component = (section_score / 100) * SECTION_BONUS_WEIGHT
    format_component  = (section_score / 100) * FORMAT_QUALITY_WEIGHT

    # Final score (capped at 100)
    final = BASE_SCORE + skill_component + similarity_component + section_component + format_component
    return round(min(final, 100), 2)
