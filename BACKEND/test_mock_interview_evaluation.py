import unittest

from services.domain_interview_service import evaluate_domain_answer
import services.gemini_service as gemini_module
from services.gemini_service import GeminiService


LOAD_BALANCER_QUESTION = (
    "Explain how a load balancer works and what algorithms it uses to distribute traffic."
)


class DomainAnswerEvaluationTests(unittest.TestCase):
    def evaluate(self, answer):
        return evaluate_domain_answer(
            LOAD_BALANCER_QUESTION,
            answer,
            role="Software Engineer",
            difficulty="Medium",
            question_bank_id="software_engineer_045",
        )

    def test_repeated_greeting_scores_near_zero(self):
        for answer in ("hello hello", "hellow hellow"):
            result = self.evaluate(answer)
            self.assertEqual(result["_evaluation_reason"], "Invalid or insufficient answer.")
            self.assertLessEqual(result["relevance"], 2)
            self.assertLessEqual(result["depth"], 1)
            self.assertLessEqual(result["communication"], 5)

    def test_valid_load_balancer_answer_scores_higher(self):
        result = self.evaluate(
            "A load balancer routes requests across backend servers after health checks. "
            "It can use round robin for simple rotation, least connections for uneven "
            "request duration, and IP hash or session affinity when a user should stay "
            "on the same backend."
        )
        self.assertEqual(result["_evaluation_source"], "domain_dataset")
        self.assertGreaterEqual(result["relevance"], 45)
        self.assertGreaterEqual(result["depth"], 35)
        self.assertGreaterEqual(result["communication"], 35)
        self.assertIn(result["_confidence"], ("medium",))

    def test_unrelated_long_answer_does_not_get_content_credit(self):
        result = self.evaluate(
            "I enjoy frontend design and public speaking. My favorite project used CSS "
            "animations, color palettes, and team planning. I also like writing clean "
            "documentation and presenting weekly updates to stakeholders."
        )
        self.assertEqual(result["_evaluation_reason"], "Off-topic answer.")
        self.assertLessEqual(result["relevance"], 2)
        self.assertLessEqual(result["depth"], 1)

    def test_short_valid_answer_gets_partial_credit(self):
        result = self.evaluate("Round robin and least connections.")
        self.assertEqual(result["_evaluation_source"], "domain_dataset")
        self.assertGreater(result["relevance"], 10)
        self.assertGreater(result["depth"], 5)
        self.assertEqual(result["_confidence"], "low")

    def test_low_semantic_match_caps_communication(self):
        result = self.evaluate(
            "I know systems are important and teams should communicate clearly in software "
            "projects, but I mostly focus on planning, meetings, and design thinking."
        )
        self.assertLessEqual(result["communication"], 45)


class FakeResponse:
    def __init__(self, status_code, payload=None, text=""):
        self.status_code = status_code
        self._payload = payload or {}
        self.text = text

    def json(self):
        return self._payload


def gemini_payload(text):
    return {
        "candidates": [
            {
                "content": {
                    "parts": [
                        {"text": text},
                    ]
                }
            }
        ]
    }


VALID_ANALYSIS = (
    '{"relevance": 80, "depth": 75, "communication": 85, '
    '"feedback": "Good answer.", '
    '"tips": ["Add detail", "Mention tradeoffs", "Keep structure"], '
    '"hint": "Mention algorithms and health checks."}'
)


class GeminiServiceRetryTests(unittest.TestCase):
    def setUp(self):
        self.original_models = gemini_module.GEMINI_MODELS

    def tearDown(self):
        gemini_module.GEMINI_MODELS = self.original_models

    def service_with(self, keys, responses):
        service = GeminiService()
        service._key_pool = keys
        service.api_key = keys[0] if keys else None
        response_iter = iter(responses)

        def fake_execute(_url, _payload, api_key):
            self.assertIn(api_key, keys)
            self.assertNotIn("key=", _url)
            return next(response_iter)

        service._execute_request = fake_execute
        return service

    def test_first_key_quota_second_key_succeeds(self):
        gemini_module.GEMINI_MODELS = [("v1beta", "gemini-test")]
        service = self.service_with(
            ["KEY_ONE", "KEY_TWO"],
            [
                FakeResponse(429, text="quota"),
                FakeResponse(200, gemini_payload(VALID_ANALYSIS)),
            ],
        )
        result = service.analyze_answer("Score this answer.")
        self.assertEqual(result["_evaluation_source"], "gemini")
        self.assertEqual(service.api_key, "KEY_TWO")
        self.assertEqual(result["relevance"], 80)

    def test_parse_error_retries_next_model(self):
        gemini_module.GEMINI_MODELS = [
            ("v1beta", "bad-json-model"),
            ("v1beta", "good-json-model"),
        ]
        service = self.service_with(
            ["KEY_ONE"],
            [
                FakeResponse(200, gemini_payload("not json")),
                FakeResponse(200, gemini_payload(VALID_ANALYSIS)),
            ],
        )
        result = service.analyze_answer("Score this answer.")
        self.assertEqual(result["_evaluation_source"], "gemini")
        self.assertEqual(result["depth"], 75)

    def test_all_models_fail_returns_fallback_reason(self):
        gemini_module.GEMINI_MODELS = [("v1beta", "gemini-test")]
        service = self.service_with(["KEY_ONE"], [FakeResponse(429, text="quota")])
        result = service.analyze_answer("Score this answer.")
        self.assertEqual(result["_evaluation_source"], "fallback")
        self.assertIn("Gemini scoring was unavailable", result["_evaluation_reason"])

    def test_missing_keys_returns_fallback_without_network(self):
        service = self.service_with([], [])
        result = service.analyze_answer("Score this answer.")
        self.assertEqual(result["_evaluation_source"], "fallback")
        self.assertIn("Gemini scoring was unavailable", result["_evaluation_reason"])


if __name__ == "__main__":
    unittest.main()
