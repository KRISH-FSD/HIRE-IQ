from .config import (
    STUDENT_PENALTY, NO_CLOUD_PENALTY, NO_LEADERSHIP_PENALTY,
    LEADERSHIP_BONUS, OPEN_SOURCE_BONUS, CERTIFICATION_BONUS,
    DIVERSE_SKILLS_BONUS, ROLE_KEYWORDS
)


def detect_role_level(jd_text):
    """
    Detect the role level from job description.
    Returns one of: intern, fresher, junior, mid, senior, lead
    """
    text_lower = jd_text.lower()

    # Check from highest to lowest
    for level in ["lead", "senior", "mid", "junior", "intern", "fresher"]:
        keywords = ROLE_KEYWORDS.get(level, [])
        if any(kw in text_lower for kw in keywords):
            return level

    return "fresher"


def calculate_recruiter_score(fit_score, penalties=None, bonuses=None):
    """
    Human-like recruiter judgement with both penalties AND bonuses.
    """
    score = fit_score

    if penalties:
        for penalty_value in penalties.values():
            score -= penalty_value

    if bonuses:
        for bonus_value in bonuses.values():
            score += bonus_value

    return round(max(min(score, 100), 0), 2)


def evaluate_recruiter_adjustments(resume_text, role_level, resume_skills_by_cat):
    """
    Evaluate role-aware penalties and bonuses.
    Returns: (penalties_dict, bonuses_dict)
    """
    penalties = {}
    bonuses = {}
    text = resume_text.lower()

    # ---- PENALTIES ----

    # Student/intern applying for non-intern roles
    if role_level in ["junior", "mid", "senior", "lead"]:
        student_indicators = ["student", "currently studying", "pursuing"]
        if any(ind in text for ind in student_indicators):
            penalties["student_profile"] = STUDENT_PENALTY

    # No cloud experience for senior/lead roles
    if role_level in ["senior", "lead"]:
        cloud_skills = resume_skills_by_cat.get("cloud_devops", [])
        if len(cloud_skills) == 0:
            penalties["no_cloud_experience"] = NO_CLOUD_PENALTY

    # No leadership for lead roles
    if role_level == "lead":
        leadership_keywords = ["led", "managed", "mentored", "directed", "headed",
                               "supervised", "team lead", "tech lead", "leadership"]
        if not any(kw in text for kw in leadership_keywords):
            penalties["no_leadership"] = NO_LEADERSHIP_PENALTY

    # ---- BONUSES ----

    # Leadership mentions for senior+ roles
    if role_level in ["senior", "lead"]:
        leadership_keywords = ["led", "managed", "mentored", "architecture",
                               "team lead", "tech lead"]
        if any(kw in text for kw in leadership_keywords):
            bonuses["leadership"] = LEADERSHIP_BONUS

    # Open source contributions
    opensource_keywords = ["open source", "open-source", "github contributions",
                          "contributor", "maintainer"]
    if any(kw in text for kw in opensource_keywords):
        bonuses["open_source"] = OPEN_SOURCE_BONUS

    # Certifications
    cert_keywords = ["certified", "certification", "aws certified",
                     "azure certified", "google certified", "pmp", "scrum master"]
    if any(kw in text for kw in cert_keywords):
        bonuses["certifications"] = CERTIFICATION_BONUS

    # Diverse skill set (covers 4+ categories)
    if len(resume_skills_by_cat) >= 4:
        bonuses["diverse_skills"] = DIVERSE_SKILLS_BONUS

    return penalties, bonuses
