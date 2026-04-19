import json
import os
import sys
import time

# Add BACKEND root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
from services.gemini_service import GeminiService

def main():
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
    gemini = GeminiService()

    current_dir = os.path.dirname(os.path.abspath(__file__))
    qb_path = os.path.join(os.path.dirname(current_dir), "DATA", "question_bank.json")
    
    if not os.path.exists(qb_path):
        print(f"❌ Error: Could not find {qb_path}")
        return

    with open(qb_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    print("🚀 Starting Question Bank Augmentation for Semantic Matching...")
    
    updated_count = 0
    limit = 50 
    
    for role, levels in data.items():
        for level, questions in levels.items():
            new_questions = []
            for q in questions:
                if isinstance(q, str) and updated_count < limit:
                    print(f"Generating for: {q[:50]}...")
                    prompt = f"""
Provide a concise, 2-3 sentence 'ideal answer' for this interview question.
Role: {role}
Question: {q}

Output ONLY the raw answer text. Do not use markdown like asterisks or bullet points.
"""
                    try:
                        # Use internal rest API caller to bypass SDK requirements
                        # By setting json_mode=False we can just read the text output
                        resp_json, status = gemini._post_to_model(
                            version="v1beta",
                            model="gemini-2.0-flash", 
                            full_prompt=prompt,
                            json_mode=False
                        )
                        
                        if status == 429:
                            print("Rate limit hit, pausing...")
                            time.sleep(5)
                            new_questions.append(q)
                            continue

                        ideal_answer = ""
                        if resp_json and "candidates" in resp_json:
                            ideal_answer = resp_json["candidates"][0]["content"]["parts"][0]["text"].strip()
                            
                        if ideal_answer:
                            new_questions.append({
                                "question": q,
                                "ideal_answer": ideal_answer
                            })
                            updated_count += 1
                            time.sleep(1.5) # rate limit buffer
                        else:
                            new_questions.append(q)
                            
                    except Exception as e:
                        print(f"⚠️ Failed: {e}")
                        new_questions.append(q)
                else:
                    new_questions.append(q)
                    
            data[role][level] = new_questions
            
    with open(qb_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)
        
    print(f"✅ Update complete! Backfilled {updated_count} questions.")

if __name__ == "__main__":
    main()
