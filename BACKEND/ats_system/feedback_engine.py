def generate_feedback(ats_score, fit_score, recruiter_score,
                      matched_skills, missing_skills,
                      category_details, section_score,
                      education_level, certification_count,
                      resume_years, jd_years_required,
                      role_level, penalties, bonuses):
    """
    Generate prioritized, actionable improvement suggestions.
    Returns a list of dicts: [{priority, category, message}, ...]
    """
    suggestions = []

    # ---- MISSING SKILLS (High Priority) ----
    if missing_skills:
        top_missing = missing_skills[:8]
        suggestions.append({
            "priority": "high",
            "category": "Missing Skills",
            "message": f"Add these in-demand skills to your resume: {', '.join(top_missing)}",
            "impact": "Could improve your ATS score by 10-20 points"
        })

    # Category-specific gaps
    for cat_name, details in category_details.items():
        if details["missing"] and details["weight"] >= 10:
            cat_label = cat_name.replace("_", " ").title()
            suggestions.append({
                "priority": "high",
                "category": f"{cat_label} Gap",
                "message": f"You're missing key {cat_label} skills: {', '.join(details['missing'][:5])}",
                "impact": f"This category has {details['weight']}% weight in scoring"
            })

    # ---- EXPERIENCE GAP ----
    if resume_years < jd_years_required:
        gap = jd_years_required - resume_years
        suggestions.append({
            "priority": "high",
            "category": "Experience Gap",
            "message": f"The JD requires {jd_years_required} years but your resume shows {resume_years} years ({gap} year gap)",
            "impact": "Experience mismatch is a primary rejection reason"
        })

    # ---- RESUME STRUCTURE ----
    if section_score < 60:
        suggestions.append({
            "priority": "medium",
            "category": "Resume Structure",
            "message": "Your resume is missing key sections. Add clearly labeled: Summary, Skills, Experience, Education, Projects",
            "impact": "Well-structured resumes score 15-20% higher in ATS systems"
        })

    if section_score < 40:
        suggestions.append({
            "priority": "high",
            "category": "Resume Format",
            "message": "Your resume lacks proper formatting. Use clear section headers like 'EDUCATION', 'EXPERIENCE', 'SKILLS'",
            "impact": "ATS systems rely on section headers to extract information"
        })

    # ---- EDUCATION ----
    if education_level == "unknown":
        suggestions.append({
            "priority": "medium",
            "category": "Education",
            "message": "Your education details are not clearly visible. Add your degree, university, and graduation year",
            "impact": "Clear education info adds credibility"
        })

    # ---- CERTIFICATIONS ----
    if certification_count == 0 and role_level in ["mid", "senior", "lead"]:
        suggestions.append({
            "priority": "medium",
            "category": "Certifications",
            "message": f"For {role_level}-level roles, professional certifications can set you apart. Consider AWS/Azure/GCP certifications or relevant industry certs",
            "impact": "Certifications can boost recruiter confidence by 10-15%"
        })

    # ---- GENERAL TIPS ----
    if ats_score < 40:
        suggestions.append({
            "priority": "high",
            "category": "Overall Match",
            "message": "Your resume has very low alignment with this JD. Consider tailoring your resume specifically for this role",
            "impact": "Customized resumes are 3x more likely to pass ATS screening"
        })
    elif ats_score < 60:
        suggestions.append({
            "priority": "medium",
            "category": "Overall Match",
            "message": "Your resume partially matches this JD. Focus on adding the missing skills and using similar language as the JD",
            "impact": "Matching JD language improves similarity scoring"
        })

    if not bonuses:
        suggestions.append({
            "priority": "low",
            "category": "Stand Out",
            "message": "Add differentiators like open-source contributions, leadership experience, or side projects to stand out",
            "impact": "These earn bonus points in recruiter evaluation"
        })

    # Sort by priority
    priority_order = {"high": 0, "medium": 1, "low": 2}
    suggestions.sort(key=lambda x: priority_order.get(x["priority"], 3))

    return suggestions


def generate_verdict(ats_score, fit_score, recruiter_score,
                     resume_years, jd_years_required):
    """
    Generate a final verdict with emoji and confidence level.
    """
    if resume_years < jd_years_required and jd_years_required > 0:
        exp_gap = jd_years_required - resume_years
        if exp_gap > 3:
            return {
                "status": "rejected",
                "label": "Not Recommended",
                "reason": f"Significant experience gap ({exp_gap} years short)",
                "confidence": "high"
            }

    if recruiter_score >= 75:
        return {
            "status": "strong_match",
            "label": "Strong Match",
            "reason": "Excellent alignment with role requirements",
            "confidence": "high"
        }
    elif recruiter_score >= 55:
        return {
            "status": "good_match",
            "label": "Good Match",
            "reason": "Solid alignment with some areas to improve",
            "confidence": "medium"
        }
    elif recruiter_score >= 40:
        return {
            "status": "possible_fit",
            "label": "Possible Fit",
            "reason": "Partial match — improvement suggestions available",
            "confidence": "low"
        }
    else:
        return {
            "status": "weak_match",
            "label": "Needs Improvement",
            "reason": "Low alignment — significant gaps found",
            "confidence": "high"
        }
