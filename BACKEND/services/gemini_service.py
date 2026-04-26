import os
import json
import re
import time
import requests
from json import JSONDecoder
from dotenv import load_dotenv

load_dotenv()

# Models to try in order of preference — confirmed available via API list probe.
GEMINI_MODELS = [
    ("v1beta", "gemini-2.5-flash"),      # newest, highest quality
    ("v1beta", "gemini-2.0-flash"),      # stable, fast
    ("v1beta", "gemini-2.0-flash-lite"), # lightweight fallback
]

REQUIRED_KEYS = ("relevance", "depth", "communication", "feedback", "tips", "hint")


def _extract_json_object(text: str) -> dict | None:
    """Parse JSON from model output: raw JSON, fenced ```json blocks, or first balanced object."""
    if not text or not text.strip():
        return None
    s = text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", s)
    if fence:
        s = fence.group(1).strip()
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass
    start = s.find("{")
    if start == -1:
        return None
    dec = JSONDecoder()
    try:
        obj, _ = dec.raw_decode(s[start:])
        return obj if isinstance(obj, dict) else None
    except json.JSONDecodeError:
        return None


class GeminiService:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY_MOCK", os.getenv("GEMINI_API_KEY"))

    @staticmethod
    def _execute_request(url, payload):
        """
        BUG-08 FIX: Removed @retry decorator — it caused Tenacity to endlessly
        retry the SAME 429-failed model before the outer model-loop could move on.
        Now we do a single attempt; 429-handling and model cycling lives in callers.
        """
        response = requests.post(
            url,
            headers={"Content-Type": "application/json"},
            json=payload,
            timeout=90,
        )
        return response

    def _post_to_model(
        self, version: str, model: str, full_prompt: str, *, json_mode: bool = True
    ) -> tuple[dict | None, int | None]:
        """
        Call Gemini REST API.
        Returns (response_json, None) on success, (None, http_status) on failure.
        BUG-08 FIX: 429 is now detected from response.status_code directly (no exception
        needed) so the caller's model-loop can break out immediately and try the next model
        or abort, rather than being stuck in Tenacity retry on the same dead model.
        """
        url = (
            f"https://generativelanguage.googleapis.com/{version}"
            f"/models/{model}:generateContent?key={self.api_key}"
        )
        gen_cfg = {
            "temperature": 0.25,
            "maxOutputTokens": 2048,
        }
        if json_mode:
            gen_cfg["responseMimeType"] = "application/json"

        payload = {
            "contents": [{"parts": [{"text": full_prompt}]}],
            "generationConfig": gen_cfg,
        }
        # One lightweight retry for transient network errors only
        for attempt in range(2):
            try:
                response = self._execute_request(url, payload)

                # 429 → surface immediately so callers can break the model loop
                if response.status_code == 429:
                    print(f"  ⛔ [{version}/{model}] HTTP 429 — quota exceeded.")
                    return None, 429

                if response.status_code == 200:
                    return response.json(), None

                if json_mode and response.status_code == 400:
                    print(f"  ⚠️  [{version}/{model}] JSON mode not accepted, retrying without.")
                    return self._post_to_model(version, model, full_prompt, json_mode=False)

                print(
                    f"  ⚠️  [{version}/{model}] HTTP {response.status_code}: "
                    f"{response.text[:200]}"
                )
                return None, response.status_code

            except Exception as e:
                print(f"  ⚠️  [{version}/{model}] Request exception (attempt {attempt+1}): {e}")
                if attempt == 0:
                    time.sleep(2)  # brief pause before single retry
                else:
                    return None, None
        return None, None

    def analyze_answer(self, prompt: str) -> dict:
        """
        Analyze interview answer using Google Gemini API via direct REST.
        Tries multiple model versions until one succeeds.
        """
        if not self.api_key:
            print("⚠️ [GeminiService] No API key in .env — returning defaults.")
            return self._get_default_analysis()

        full_prompt = (
            f"{prompt}\n\n"
            "IMPORTANT: Return ONLY a valid JSON object (no markdown) with these keys:\n"
            '  "relevance" (0-100), "depth" (0-100), "communication" (0-100),\n'
            '  "feedback" (string), "tips" (array of exactly 3 strings), "hint" (string).'
        )

        key_preview = self.api_key[:5]
        print(f"🚀 [GeminiService] Trying {len(GEMINI_MODELS)} model(s) "
              f"(Key: {key_preview}...)...")

        for version, model in GEMINI_MODELS:
            print(f"  → Trying {version}/{model} ...")
            data, http_err = self._post_to_model(version, model, full_prompt, json_mode=True)
            if data is None:
                if http_err == 429:
                    print(
                        "  ⛔ [GeminiService] HTTP 429 — project quota exceeded. "
                        "Skipping other models (same quota)."
                    )
                    break
                continue

            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"]
            except (KeyError, IndexError):
                print(f"  ❌ [{version}/{model}] Unexpected response format — skipping.")
                continue

            print(f"✅ [GeminiService] Got response from {version}/{model} "
                  f"({len(text)} chars)")

            analysis = _extract_json_object(text)
            if analysis is None:
                print("  ❌ [GeminiService] Could not parse JSON from model text — skipping.")
                continue

            missing = [k for k in REQUIRED_KEYS if k not in analysis]
            if missing:
                print(f"  ❌ [GeminiService] Missing keys {missing} — skipping.")
                continue

            if not isinstance(analysis.get("tips"), list):
                print("  ❌ [GeminiService] 'tips' must be a list — skipping.")
                continue

            print("✅ [GeminiService] Successfully parsed AI analysis.")
            analysis["_evaluation_source"] = "gemini"
            return analysis

        # All models failed — using defaults.
        print("❌ [GeminiService] All Gemini models failed — using defaults.")
        return self._get_default_analysis()

    def fast_evaluate(self, question_text: str, transcript: str) -> int:
        """
        Fast-Pass evaluation returning ONLY a score from 0-100.
        Designed for < 2 second response for adaptive difficulty.
        """
        if not self.api_key or not transcript or len(transcript.strip()) < 5:
            return 50

        # We use a very short prompt to minimize Time-To-First-Token
        full_prompt = (
            f"As an AI Interview Scorer, evaluate this transcript against the question.\n"
            f"QUESTION: '{question_text}'\n"
            f"TRANSCRIPT: '{transcript}'\n\n"
            "Return ONLY a raw integer between 0 and 100 representing the overall quality, relevance, and communication. No text, no JSON, just the number."
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, full_prompt, json_mode=False)
            if data is None:
                continue
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                # Extract first number found
                import re
                match = re.search(r'\d+', text)
                if match:
                    score = int(match.group())
                    return min(100, max(0, score))
            except Exception:
                continue
                
        return 70 # Default fallback score


    def generate_fast_feedback(self, question: str, transcript: str, metrics: dict) -> str:
        """
        Generate a short, 2-sentence actionable feedback for the student
        based on their specific answer and performance metrics.
        """
        if not self.api_key or not transcript or len(transcript.strip()) < 10:
            return "Good start! Try to provide more specific examples in your next answer to show your expertise."

        prompt = (
            f"As an expert interview coach, give a student SHORT, ACTIONABLE feedback (max 25 words).\n"
            f"QUESTION: {question}\n"
            f"ANSWER: {transcript}\n"
            f"METRICS: {json.dumps(metrics)}\n\n"
            "Focus on one thing they did well and one 'Pro-Tip' for the next question. Use an encouraging, student-friendly tone."
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, prompt, json_mode=False)
            if data:
                try:
                    text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                    if text: return text
                except Exception: continue
        
        return "Great effort! Focus on maintaining consistent eye contact and structured delivery using the STAR method for your next response."

    def generate_coach_feedback(self, question: str, transcript: str, mode: str) -> dict:
        """
        Phase 3 - Comprehensive coaching evaluation.
        Returns a detailed JSON with scores (0-100) and actionable lists.
        """
        if not self.api_key or not transcript or len(transcript.strip()) < 5:
            return self._get_default_coach_feedback()

        prompt = (
            f"You are an expert Interview Coach. Evaluate the candidate's answer.\n"
            f"MODE: {mode}\n"
            f"QUESTION: {question}\n"
            f"ANSWER: {transcript}\n\n"
            "Analyze the response on 5 dimensions: relevance, clarity, structure, confidence, correctness.\n"
            "Return ONLY a JSON object exactly matching this structure:\n"
            "{\n"
            '  "relevance": 80,\n'
            '  "clarity": 75,\n'
            '  "structure": 70,\n'
            '  "confidence": 85,\n'
            '  "correctness": 90,\n'
            '  "strengths": ["Clear opening", "Good use of examples"],\n'
            '  "improvements": ["Lacked a measurable result", "A bit repetitive"],\n'
            '  "sample_answer": "A strong answer would sound like..."\n'
            "}"
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, prompt, json_mode=True)
            if data:
                try:
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    result = _extract_json_object(text)
                    if result and "relevance" in result and "strengths" in result:
                        return result
                except Exception:
                    continue
        
        return self._get_default_coach_feedback()

    def _get_default_coach_feedback(self) -> dict:
        """Fallback for coach feedback."""
        return {
            "relevance": 70,
            "clarity": 70,
            "structure": 70,
            "confidence": 70,
            "correctness": 70,
            "strengths": ["You provided an answer."],
            "improvements": ["Try to be more specific next time.", "Check AI service connection."],
            "sample_answer": "A model answer would directly address the core topic with clear examples."
        }


    def generate_hint(self, question_text: str, role: str, difficulty: str) -> dict:
        """
        Generate a detailed model answer (hint) for a specific interview question.
        Used on the report page to show 'what a good answer looks like'.
        """
        if not self.api_key:
            return {"hint": "Think about the key technical tradeoffs and mention a specific project example."}

        full_prompt = (
            f"Provide a high-quality, professional 'Model Answer' for the following interview question.\n"
            f"QUESTION: \"{question_text}\"\n"
            f"TARGET ROLE: {role}\n"
            f"DIFFICULTY: {difficulty}\n\n"
            "Requirements:\n"
            "- Tone: Professional, confident, and structured (e.g., STAR method if applicable).\n"
            "- Length: 3-5 sentences.\n"
            "- Content: Mention specific technical details or soft skills expected for this role.\n\n"
            "Return ONLY a JSON object with this key:\n"
            '  "hint" (the detailed model answer string).'
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, full_prompt, json_mode=True)
            if data is None:
                continue
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                result = _extract_json_object(text)
                if result and "hint" in result:
                    return result
            except Exception:
                continue

        return {"hint": "A strong answer would involve explaining your specific experience, the tools used, and the measurable impact of your work."}

    def generate_question(self, role: str, difficulty: str, topic: str = "Technical") -> dict:
        """
        Generate a single interview question dynamically based on role and difficulty.
        """
        if not self.api_key:
            return {"text": f"Tell me about your experience as a {role}.", "topic": "General"}

        full_prompt = (
            f"Generate a single, unique, and professional interview question for a {role} candidate.\n"
            f"Difficulty Level: {difficulty}\n"
            f"Focus Area: {topic}\n\n"
            "Return ONLY a JSON object with these keys:\n"
            '  "text" (the question string),\n'
            '  "topic" (one word topic like Technical, Behavioral, Situational).'
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, full_prompt, json_mode=True)
            if data is None:
                if http_err == 429:
                    print(
                        "  ⛔ [GeminiService] HTTP 429 on generate_question — quota exceeded; "
                        "using fallback question text."
                    )
                    break
                continue
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                result = _extract_json_object(text)
                if result and "text" in result:
                    return result
            except Exception:
                continue

        return {"text": f"How do you handle complex challenges in a {role} role?", "topic": "Behavioral"}

    def generate_contextual_questions(self, role: str, difficulty: str, num_questions: int, resume_text: str, jd_text: str) -> list[str]:
        """
        Generate hyper-personalized questions based on candidate resume and target JD.
        """
        if not self.api_key or (not resume_text and not jd_text):
            return [f"Tell me about your background and why you are a fit for {role}."]

        prompt = (
            f"You are a Senior Technical Recruiter hiring a {difficulty} level {role}.\n"
            f"Generate {num_questions} highly targeted mock interview questions based on the candidate's resume and the job description.\n\n"
        )
        if jd_text:
            prompt += f"JOB DESCRIPTION:\n```\n{jd_text[:1500]}\n```\n\n"
        if resume_text:
            prompt += f"CANDIDATE RESUME:\n```\n{resume_text[:2000]}\n```\n\n"
        
        prompt += (
            "Focus on skill gaps, specific projects mentioned in their resume, and core requirements from the JD.\n"
            "Return ONLY a JSON object with this exact structure:\n"
            '{"questions": ["question 1", "question 2"]}'
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, prompt, json_mode=True)
            if data is None:
                continue
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                result = _extract_json_object(text)
                if result and isinstance(result.get("questions"), list) and len(result["questions"]) > 0:
                    return result["questions"]
            except Exception:
                continue

        # Fallback
        return [f"Based on your resume, what has been your most challenging project as a {role}?"]

    def generate_mode_question(
        self,
        role: str,
        difficulty: str,
        mode: str,
        experience_level: str = "mid",
        company_target: str = "FAANG",
    ) -> str:
        """
        Phase 2 — Generate a single mode-specific interview question.
        Modes: behavioral | hr | technical_hr
        Falls back to a sensible default if the API fails.
        """
        if not self.api_key:
            return self._mode_fallback(role, mode)

        exp_map = {"fresher": "entry-level (0-1 years)", "mid": "mid-level (2-4 years)", "senior": "senior-level (5+ years)"}
        exp_str = exp_map.get(experience_level, "mid-level")

        if mode == "behavioral":
            prompt = (
                f"You are a {company_target} interviewer conducting a behavioral interview for a {exp_str} {role}.\n"
                f"Generate ONE behavioral interview question using the STAR method (Situation, Task, Action, Result).\n"
                f"The question should be {difficulty} difficulty and require a structured, specific answer about a real past experience.\n"
                f"Focus on: teamwork, leadership, conflict resolution, handling failure, or cross-functional collaboration.\n"
                f"Return ONLY raw question text. No preamble, no JSON, no labels."
            )
        elif mode == "hr":
            prompt = (
                f"You are an HR interviewer at a {company_target} company interviewing a {exp_str} {role} candidate.\n"
                f"Generate ONE HR interview question focused on: motivation, culture fit, career goals, salary expectations, or work-life preferences.\n"
                f"The question should feel natural and conversational, like a real HR screen.\n"
                f"Return ONLY raw question text. No preamble, no JSON, no labels."
            )
        elif mode == "technical_hr":
            prompt = (
                f"You are a {company_target} Technical HR interviewer evaluating a {exp_str} {role}.\n"
                f"Generate ONE question that blends technical knowledge with behavioral/soft skills — "
                f"for example: 'How did you handle technical debt in a past project?' or 'Describe a time your technical decision impacted the business.'\n"
                f"Difficulty: {difficulty}. The question must require BOTH domain knowledge AND soft skills to answer well.\n"
                f"Return ONLY raw question text. No preamble, no JSON, no labels."
            )
        else:
            return self._mode_fallback(role, mode)

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, prompt, json_mode=False)
            if http_err == 429:
                break
            if data is None:
                continue
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                if len(text) > 20:
                    return text
            except Exception:
                continue

        return self._mode_fallback(role, mode)

    def _mode_fallback(self, role: str, mode: str) -> str:
        """Return a sensible fallback question when Gemini is unavailable."""
        fallbacks = {
            "behavioral":   f"Describe a situation where you had to work under pressure as a {role}. What was the outcome?",
            "hr":           f"What motivated you to pursue a career as a {role}, and where do you see yourself in 5 years?",
            "technical_hr": f"Tell me about a time when a technical decision you made as a {role} directly impacted your team or business.",
        }
        return fallbacks.get(mode, f"Tell me about your experience as a {role}.")

    def _get_default_analysis(self) -> dict:
        return {
            "relevance": 70,
            "depth": 65,
            "communication": 75,
            "feedback": (
                "We could not reach the AI scoring service (quota, network, or server error). "
                "Scores below are placeholders — try again in a few minutes or check your Gemini API quota."
            ),
            "tips": [
                "Verify GEMINI_API_KEY and billing/quota in Google AI Studio",
                "Retry this question after a short wait if you saw HTTP 429 in server logs",
                "Your voice metrics and transcript were still saved for this attempt",
            ],
            "hint": (
                "When AI scoring works, you will see feedback tailored to your answer vs. the question."
            ),
            "_evaluation_source": "fallback",
        }


    def generate_keywords(self, question_text: str) -> list[str]:
        """
        Generate 5-8 key technical terms or concepts associated with a question.
        Used for real-time frontend matching.
        """
        if not self.api_key:
            return []

        prompt = (
            f"For the interview question: '{question_text}'\n"
            "List 5-8 essential technical keywords, concepts, or terms that a high-quality answer should mention.\n"
            "Return ONLY a JSON array of strings. No preamble, no explanation."
        )

        for version, model in GEMINI_MODELS:
            data, http_err = self._post_to_model(version, model, prompt, json_mode=True)
            if data:
                try:
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    result = _extract_json_object(text)
                    if isinstance(result, list): return result
                    if isinstance(result, dict) and "keywords" in result: return result["keywords"]
                except Exception: continue
        return []

gemini_service = GeminiService()

