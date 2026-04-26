import json
import os
import random
from services.gemini_service import gemini_service

class QuestionBankManager:
    def __init__(self):
        self.bank_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "DATA", "question_bank.json")
        self.questions = {}
        self._load_bank()

    def _load_bank(self):
        if os.path.exists(self.bank_path):
            try:
                with open(self.bank_path, "r", encoding="utf-8") as f:
                    self.questions = json.load(f)
            except Exception as e:
                print(f"[QuestionBankManager] Error loading bank: {e}")

    def generate_questions(self, mode: str, role: str, difficulty: str, count: int, resume_text: str = None) -> list:
        """
        Generate a list of questions for the training session.
        Mode can be 'domain', 'hr', 'resume'
        """
        results = []
        
        # Determine topics based on mode
        if mode == "domain":
            # For domain, use the static question bank if available
            diff_key = difficulty.capitalize()
            if role in self.questions and diff_key in self.questions[role]:
                bank_qs = self.questions[role][diff_key]
                selected = random.sample(bank_qs, min(count, len(bank_qs)))
                for q_text in selected:
                    results.append({
                        "text": q_text,
                        "type": "domain",
                        "skill_tag": "technical"
                    })
            
            # Fill remaining with Gemini if bank is exhausted or role not found
            while len(results) < count:
                q = gemini_service.generate_mode_question(role, difficulty, "technical_hr")
                results.append({
                    "text": q,
                    "type": "domain",
                    "skill_tag": "technical"
                })
        elif mode == "hr":
            # For HR, generate behavioral/HR questions
            for i in range(count):
                # mix hr and behavioral
                q_mode = "hr" if i % 2 == 0 else "behavioral"
                q = gemini_service.generate_mode_question(role, difficulty, q_mode)
                results.append({
                    "text": q,
                    "type": "hr",
                    "skill_tag": "communication"
                })
        elif mode == "resume":
            # For resume, use contextual generation
            if resume_text:
                qs = gemini_service.generate_contextual_questions(role, difficulty, count, resume_text, "")
                for q in qs:
                    results.append({
                        "text": q,
                        "type": "resume",
                        "skill_tag": "experience"
                    })
            else:
                # Fallback if no resume text
                for i in range(count):
                    q = gemini_service.generate_mode_question(role, difficulty, "behavioral")
                    results.append({
                        "text": q,
                        "type": "resume",
                        "skill_tag": "experience"
                    })
        
        # Ensure we have exactly `count` questions
        while len(results) < count:
            results.append({
                "text": f"Can you tell me more about your experience as a {role}?",
                "type": mode,
                "skill_tag": "general"
            })
            
        return results[:count]

question_bank_manager = QuestionBankManager()
