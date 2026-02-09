# from rapidfuzz import fuzz
# from .config import MATCH, SIMILAR, BASE_SCORE, SKILLS_LIST

# def extract_skills(text):
#     return [skill for skill in SKILLS_LIST if skill in text]

# def calculate_similarity(resume_text,jd_text):
#     return fuzz.partial_ratio(resume_text,jd_text)

# def calculate_ats_score(jd_skills,resume_skills,similarity):
#     if not jd_skills:
#         return BASE_SCORE

#     matched_skills=set(jd_skills)&set(resume_skills)
#     skill_score=(len(matched_skills)/len(jd_skills))*MATCH
#     similarity_score=(similarity/100)*SIMILAR

#     finalscore=skill_score+similarity_score+BASE_SCORE
#     return round(finalscore,2)    


# ats_logic.py

from rapidfuzz import fuzz
from .config import SKILLS_LIST, SKILL_MATCH_WEIGHT, SIMILARITY_WEIGHT, BASE_SCORE

def extract_skills(text):
    return [skill for skill in SKILLS_LIST if skill in text]

def calculate_similarity(resume_text, jd_text):
    return fuzz.partial_ratio(resume_text, jd_text)

def calculate_ats_score(jd_skills, resume_skills, similarity):
    if not jd_skills:
        return BASE_SCORE

    matched_skills = set(jd_skills) & set(resume_skills)
    skill_score = (len(matched_skills) / len(jd_skills)) * SKILL_MATCH_WEIGHT
    similarity_score = (similarity / 100) * SIMILARITY_WEIGHT

    final_score = skill_score + similarity_score + BASE_SCORE
    return round(final_score, 2)
