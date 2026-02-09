# app.py

from flask import Flask, request, jsonify
from flask_cors import CORS

from ats_system.resume_parser import extract_resume_text as extract_text
from ats_system.text_utils import clean_text
from ats_system.ats_logic import extract_skills, calculate_similarity, calculate_ats_score

app = Flask(__name__)
CORS(app)

@app.route("/api/ats-check", methods=["POST"])
def ats_check():
    resume_file = request.files.get("resume")
    job_description = request.form.get("job_description")

    if not resume_file or not job_description:
        return jsonify({"error": "Resume and Job Description are required"}), 400

    # Extract & clean text
    resume_text = clean_text(extract_text(resume_file))
    jd_text = clean_text(job_description)

    # Skill extraction
    jd_skills = extract_skills(jd_text)
    resume_skills = extract_skills(resume_text)

    # Similarity & score
    similarity = calculate_similarity(resume_text, jd_text)
    ats_score = calculate_ats_score(jd_skills, resume_skills, similarity)

    return jsonify({
        "ats_score": ats_score,
        "jd_match_percentage": similarity,
        "matched_skills": list(set(jd_skills) & set(resume_skills)),
        "missing_skills": list(set(jd_skills) - set(resume_skills))
    })

if __name__ == "__main__":
    app.run(debug=True)
