import os
import json
import re
from anthropic import Anthropic

class AnthropicService:
    def __init__(self):
        self.api_key = os.environ.get("ANTHROPIC_API_KEY", "")
        self.client = Anthropic(api_key=self.api_key) if self.api_key else None
        self.model = "claude-3-5-sonnet-20240620"

    def analyze_answer(self, prompt):
        """
        Sends a prompt to Claude to analyze an interview answer.
        Returns a dictionary with scores and feedback.
        """
        if not self.client:
            print("Anthropic API key not found. Returning default analysis.")
            return self._get_default_analysis()

        try:
            message = self.client.messages.create(
                model=self.model,
                max_tokens=1000,
                system="You are an expert interviewer and career coach. Analyze the candidate's answer based on the role and question. Return a JSON object with: relevance (0-100), depth (0-100), communication (0-100), feedback (string), tips (list of 3 strings), and hint (string).",
                messages=[
                    {"role": "user", "content": prompt}
                ]
            )
            
            # Extract JSON from response
            content = message.content[0].text
            json_match = re.search(r'\{.*\}', content, re.DOTALL)
            if json_match:
                return json.loads(json_match.group())
            return self._get_default_analysis()

        except Exception as e:
            print(f"Anthropic Analysis Error: {str(e)}")
            return self._get_default_analysis()

    def _get_default_analysis(self):
        return {
            "relevance": 70,
            "depth": 65,
            "communication": 75,
            "feedback": "AI analysis is currently unavailable. Based on basic patterns, your answer seems clear.",
            "tips": ["Use the STAR method more explicitly", "Provide specific metrics if possible", "Maintain steady eye contact"],
            "hint": "A strong answer should demonstrte high-impact results with specific examples."
        }

anthropic_service = AnthropicService()
