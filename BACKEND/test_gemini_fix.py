#!/usr/bin/env python
"""Quick test for the new GeminiService multi-model fallback."""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from services.gemini_service import gemini_service

print("=" * 60)
print("  HireIQ — Gemini Service Connectivity Test")
print("=" * 60)

test_prompt = """
Analyze the following interview answer for:
Question: Tell me about yourself.
Role: Software Engineer
Transcript: I am a software engineer with 3 years of experience in Python and React.

Provide:
1. Relevance Score (0-100)
2. Depth Score (0-100)
3. Communication Score (0-100)
4. Feedback Sentence
5. Improvement Tips (3 bullets)
6. Ideal Answer Hint
"""

result = gemini_service.analyze_answer(test_prompt)
print("\n--- Result ---")
if "error" not in result:
    print(f"✅ SUCCESS! Got real Gemini response:")
    for k, v in result.items():
        print(f"  {k}: {v}")
else:
    print(f"❌ FAILED: {result}")
