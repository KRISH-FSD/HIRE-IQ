# app.py — HireIQ ATS Backend API

from flask import Flask, request, jsonify
from flask_cors import CORS
import re

# Core ATS imports
from ats_system.resume_parser import extract_resume_text
from ats_system.text_utils import clean_text, clean_text_nlp, normalize_skill
from ats_system.ats_logic import (
    extract_skills,
    extract_skills_by_category,
    extract_jd_keywords,
    calculate_similarity,
    calculate_category_skill_score,
    calculate_ats_score
)
from ats_system.section_parser import (
    detect_sections,
    extract_education_level,
    extract_certifications,
    count_projects,
    calculate_section_score
)
from ats_system.fit_logic import calculate_fit_score
from ats_system.recruiter_logic import (
    detect_role_level,
    calculate_recruiter_score,
    evaluate_recruiter_adjustments
)
from ats_system.feedback_engine import generate_feedback, generate_verdict

app = Flask(__name__)
CORS(app)

# ============================================================
# UTILITY FUNCTIONS
# ============================================================

def extract_years_of_experience(text):
    """Extract years of experience from text."""
    matches = re.findall(r"(\d+)\+?\s*(years|year|yrs|yr)", text.lower())
    if matches:
        return max(int(m[0]) for m in matches)
    return 0


# ============================================================
# ATS CHECK API — ADVANCED PIPELINE
# ============================================================

@app.route("/api/ats-check", methods=["POST"])
def ats_check():
    # ---- INPUT VALIDATION ----
    resume_file = request.files.get("resume")
    job_description = request.form.get("job_description")

    if not resume_file:
        return jsonify({"error": "Resume file is required"}), 400
    if not job_description:
        return jsonify({"error": "Job Description is required"}), 400

    # Check file type
    allowed_extensions = [".pdf", ".docx", ".txt"]
    filename = resume_file.filename.lower()
    if not any(filename.endswith(ext) for ext in allowed_extensions):
        return jsonify({
            "error": f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}"
        }), 400

    try:
        # ====================================================
        # STEP 1: Extract resume text + metadata
        # ====================================================
        resume_raw, metadata = extract_resume_text(resume_file)

        if not metadata["extraction_success"]:
            return jsonify({
                "error": f"Failed to read resume: {metadata['error']}"
            }), 400

        if not resume_raw.strip():
            return jsonify({
                "error": "Could not extract any text from the resume. The file might be image-based or empty."
            }), 400

        # ====================================================
        # STEP 2: Clean text (basic + NLP)
        # ====================================================
        resume_text = clean_text(resume_raw)
        jd_text = clean_text(job_description)

        resume_text_nlp = clean_text_nlp(resume_raw)
        jd_text_nlp = clean_text_nlp(job_description)

        # ====================================================
        # STEP 3: Section parsing
        # ====================================================
        sections = detect_sections(resume_raw)
        section_score = calculate_section_score(sections)

        # ====================================================
        # STEP 4: Education & Certifications
        # ====================================================
        education_level, education_score = extract_education_level(
            sections.get("education", "") + " " + resume_text
        )
        certifications = extract_certifications(
            sections.get("certifications", "") + " " + resume_text
        )
        project_count = count_projects(
            sections.get("projects", "") + " " + resume_text
        )

        # ====================================================
        # STEP 5: Skill extraction (category-aware)
        # ====================================================
        jd_skills, jd_skills_by_cat = extract_jd_keywords(jd_text)
        resume_skills = extract_skills(resume_text)
        resume_skills_by_cat = extract_skills_by_category(resume_text)

        matched_skills = list(set(jd_skills) & set(resume_skills))
        missing_skills = list(set(jd_skills) - set(resume_skills))

        # Category-wise breakdown
        cat_score, category_details = calculate_category_skill_score(
            jd_skills_by_cat, resume_skills_by_cat
        )

        # ====================================================
        # STEP 6: Similarity score
        # ====================================================
        similarity = calculate_similarity(resume_text, jd_text)

        # ====================================================
        # STEP 7: ATS score
        # ====================================================
        ats_score = calculate_ats_score(
            jd_skills, resume_skills, similarity,
            jd_skills_by_cat=jd_skills_by_cat,
            resume_skills_by_cat=resume_skills_by_cat,
            section_score=section_score
        )

        # ====================================================
        # STEP 8: Role level & Experience
        # ====================================================
        role_level = detect_role_level(jd_text)

        resume_years = extract_years_of_experience(resume_text)
        jd_years_required = extract_years_of_experience(jd_text)

        if jd_years_required == 0:
            if "fresher" in jd_text or "0 year" in jd_text:
                jd_years_required = 0
            else:
                jd_years_required = 2

        # Fresher-safe experience
        if resume_years == 0 and role_level in ["fresher", "intern"]:
            resume_years = 1

        # ====================================================
        # STEP 9: Fit score (multi-factor)
        # ====================================================
        fit_score = calculate_fit_score(
            ats_score,
            resume_years,
            jd_years_required,
            education_score=education_score,
            certification_count=len(certifications),
            role_level=role_level
        )

        # ====================================================
        # STEP 10: Recruiter evaluation
        # ====================================================
        penalties, bonuses = evaluate_recruiter_adjustments(
            resume_text, role_level, resume_skills_by_cat
        )

        recruiter_score = calculate_recruiter_score(
            fit_score,
            penalties=penalties,
            bonuses=bonuses
        )

        # ====================================================
        # STEP 11: Verdict & Feedback
        # ====================================================
        verdict = generate_verdict(
            ats_score, fit_score, recruiter_score,
            resume_years, jd_years_required
        )

        suggestions = generate_feedback(
            ats_score, fit_score, recruiter_score,
            matched_skills, missing_skills,
            category_details, section_score,
            education_level, len(certifications),
            resume_years, jd_years_required,
            role_level, penalties, bonuses
        )

        # ====================================================
        # STEP 12: Rich API Response
        # ====================================================
        return jsonify({
            # --- Core Scores ---
            "ats_score": round(ats_score, 2),
            "fit_score": round(fit_score, 2),
            "recruiter_score": round(recruiter_score, 2),
            "jd_match_percentage": round(similarity, 2),

            # --- Verdict ---
            "verdict": verdict,

            # --- Skills Breakdown ---
            "matched_skills": sorted(matched_skills),
            "missing_skills": sorted(missing_skills),
            "category_breakdown": category_details,
            "category_skill_score": cat_score,

            # --- Experience ---
            "role_level": role_level,
            "resume_years": resume_years,
            "jd_years_required": jd_years_required,

            # --- Education & Certs ---
            "education_level": education_level,
            "education_score": education_score,
            "certifications": certifications,

            # --- Resume Quality ---
            "section_score": section_score,
            "project_count": project_count,

            # --- Adjustments ---
            "penalties": penalties,
            "bonuses": bonuses,

            # --- Suggestions ---
            "suggestions": suggestions,

            # --- Resume Metadata ---
            "resume_metadata": metadata
        })

    except Exception as e:
        return jsonify({
            "error": f"Analysis failed: {str(e)}"
        }), 500


# ============================================================
# HEALTH CHECK
# ============================================================

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "HireIQ ATS"})


if __name__ == "__main__":
    app.run(debug=True)
