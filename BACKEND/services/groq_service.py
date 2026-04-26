import os
import json
import re
from groq import Groq

class GroqService:
    """Ultra-high performance AI evaluation using Groq's LPU inference."""
    
    def __init__(self):
        self.api_key = os.getenv("GROQ_API_KEY", "")
        self.client = None
        if self.api_key:
            try:
                self.client = Groq(api_key=self.api_key)
                print("[GroqService] ⚡ Groq Cloud client initialized for Fast-Pass Evaluation.")
            except Exception as e:
                print(f"[GroqService] ❌ Failed to initialize Groq client: {e}")

    def fast_evaluate(self, question_text: str, transcript: str) -> int:
        """
        Sub-second evaluation returning ONLY a score from 0-100.
        Uses Llama-3-70b for high reasoning quality at extreme speed.
        """
        if not self.client or not transcript or len(transcript.strip()) < 5:
            return 70

        try:
            # We use a system prompt to enforce strict output format
            completion = self.client.chat.completions.create(
                model="llama3-70b-8192",
                messages=[
                    {
                        "role": "system", 
                        "content": "You are a professional interview scorer. Evaluate the user's transcript against the question. Return ONLY a single raw integer between 0 and 100. No explanation, no punctuation, JUST the number."
                    },
                    {
                        "role": "user", 
                        "content": f"QUESTION: {question_text}\nANSWER: {transcript}"
                    }
                ],
                temperature=0.1,
                max_tokens=5,
            )
            
            text = completion.choices[0].message.content.strip()
            match = re.search(r'\d+', text)
            if match:
                score = int(match.group())
                print(f"[GroqService] ⚡ Fast Score: {score}")
                return min(100, max(0, score))
        except Exception as e:
            print(f"[GroqService] ⚠️ Fast evaluation failed: {e}")
            
        return 70 # Default fallback

    def generate_coach_quick_feedback(self, question: str, transcript: str) -> dict:
        """
        Phase 3 - Generate a hyper-fast JSON feedback object.
        Used for quick inline coaching during the session.
        """
        if not self.client or not transcript or len(transcript.strip()) < 10:
            return {"feedback": "Good effort. Try to expand on your points next time."}

        try:
            completion = self.client.chat.completions.create(
                model="llama3-8b-8192",
                messages=[
                    {
                        "role": "system", 
                        "content": 'You are an expert interview coach. Provide a short, actionable feedback tip. Return ONLY a JSON object: {"feedback": "Your 2 sentence tip here"}'
                    },
                    {
                        "role": "user", 
                        "content": f"QUESTION: {question}\nANSWER: {transcript}"
                    }
                ],
                temperature=0.5,
                max_tokens=100,
            )
            
            text = completion.choices[0].message.content.strip()
            
            # Extract JSON
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                return json.loads(match.group())
            return {"feedback": text} # Fallback to raw text if parsing fails
        except Exception as e:
            print(f"[GroqService] ⚠️ Fast feedback failed: {e}")
        
        return {"feedback": "Great effort! Focus on maintaining a steady pace."}

groq_service = GroqService()
