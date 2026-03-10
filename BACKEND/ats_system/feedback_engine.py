# ats_system/feedback_engine.py — Suggestions & verdict generation


# ══════════════════════════════════════════════════════════════════
#  FEEDBACK GENERATION
# ══════════════════════════════════════════════════════════════════

def generate_feedback(ats_score, fit_score, recruiter_score,
                      matched_skills, missing_skills,
                      category_details, section_score,
                      education_level, certification_count,
                      resume_years, jd_years_required,
                      role_level, penalties, bonuses):
    """Generate prioritized, actionable improvement suggestions.
    Returns: [{priority, category, message, impact}, ...]
    """
    suggestions = []

    # ── Missing skills (high priority) ────────────────────────
    if missing_skills:
        suggestions.append({
            "priority": "high",
            "category": "Missing Skills",
            "message":  f"Add these in-demand skills to your resume: {', '.join(missing_skills[:8])}",
            "impact":   "Could improve your ATS score by 10-20 points",
        })

    # Category-specific gaps
    for cat_name, details in category_details.items():
        if details["missing"] and details["weight"] >= 10:
            label = cat_name.replace("_", " ").title()
            suggestions.append({
                "priority": "high",
                "category": f"{label} Gap",
                "message":  f"You're missing key {label} skills: {', '.join(details['missing'][:5])}",
                "impact":   f"This category has {details['weight']}% weight in scoring",
            })

    # ── Experience gap ────────────────────────────────────────
    if resume_years < jd_years_required:
        gap = jd_years_required - resume_years
        suggestions.append({
            "priority": "high",
            "category": "Experience Gap",
            "message":  f"JD requires {jd_years_required} years but resume shows {resume_years} years ({gap} year gap)",
            "impact":   "Experience mismatch is a primary rejection reason",
        })

    # ── Resume structure ──────────────────────────────────────
    if section_score < 60:
        suggestions.append({
            "priority": "medium",
            "category": "Resume Structure",
            "message":  "Missing key sections. Add: Summary, Skills, Experience, Education, Projects",
            "impact":   "Well-structured resumes score 15-20% higher in ATS systems",
        })

    if section_score < 40:
        suggestions.append({
            "priority": "high",
            "category": "Resume Format",
            "message":  "Lacks proper formatting. Use clear headers: 'EDUCATION', 'EXPERIENCE', 'SKILLS'",
            "impact":   "ATS systems rely on section headers to extract information",
        })

    # ── Education ─────────────────────────────────────────────
    if education_level == "unknown":
        suggestions.append({
            "priority": "medium",
            "category": "Education",
            "message":  "Education details not clearly visible. Add degree, university, and graduation year",
            "impact":   "Clear education info adds credibility",
        })

    # ── Certifications ────────────────────────────────────────
    if certification_count == 0 and role_level in ["mid", "senior", "lead"]:
        suggestions.append({
            "priority": "medium",
            "category": "Certifications",
            "message":  f"For {role_level}-level roles, consider AWS/Azure/GCP or industry certifications",
            "impact":   "Certifications can boost recruiter confidence by 10-15%",
        })

    # ── Overall match ─────────────────────────────────────────
    if ats_score < 40:
        suggestions.append({
            "priority": "high",
            "category": "Overall Match",
            "message":  "Very low alignment with JD. Consider tailoring your resume for this role",
            "impact":   "Customized resumes are 3x more likely to pass ATS screening",
        })
    elif ats_score < 60:
        suggestions.append({
            "priority": "medium",
            "category": "Overall Match",
            "message":  "Partial match. Focus on adding missing skills and using JD language",
            "impact":   "Matching JD language improves similarity scoring",
        })

    # ── Stand out ─────────────────────────────────────────────
    if not bonuses:
        suggestions.append({
            "priority": "low",
            "category": "Stand Out",
            "message":  "Add differentiators: open-source contributions, leadership, or side projects",
            "impact":   "These earn bonus points in recruiter evaluation",
        })

    # Sort by priority
    priority_order = {"high": 0, "medium": 1, "low": 2}
    suggestions.sort(key=lambda x: priority_order.get(x["priority"], 3))

    return suggestions


# ══════════════════════════════════════════════════════════════════
#  VERDICT GENERATION
# ══════════════════════════════════════════════════════════════════

def generate_verdict(ats_score, fit_score, recruiter_score,
                     resume_years, jd_years_required):
    """Generate final verdict with status and confidence level."""

    # Check for significant experience gap
    if resume_years < jd_years_required and jd_years_required > 0:
        exp_gap = jd_years_required - resume_years
        if exp_gap > 3:
            return {
                "status":     "rejected",
                "label":      "Not Recommended",
                "reason":     f"Significant experience gap ({exp_gap} years short)",
                "confidence": "high",
            }

    if recruiter_score >= 75:
        return {
            "status":     "strong_match",
            "label":      "Strong Match",
            "reason":     "Excellent alignment with role requirements",
            "confidence": "high",
        }
    elif recruiter_score >= 55:
        return {
            "status":     "good_match",
            "label":      "Good Match",
            "reason":     "Solid alignment with some areas to improve",
            "confidence": "medium",
        }
    elif recruiter_score >= 40:
        return {
            "status":     "possible_fit",
            "label":      "Possible Fit",
            "reason":     "Partial match — improvement suggestions available",
            "confidence": "low",
        }
    else:
        return {
            "status":     "weak_match",
            "label":      "Needs Improvement",
            "reason":     "Low alignment — significant gaps found",
            "confidence": "high",
        }
