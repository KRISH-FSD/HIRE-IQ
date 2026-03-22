#!/usr/bin/env python
"""
Isolated Gemini REST API test — does NOT import whisper, flask, or other heavy deps.
Tests the multi-model fallback logic directly via HTTP.
"""
import os
import json
import re
import requests
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
print(f"API Key found: {'YES' if api_key else 'NO'}")
if api_key:
    print(f"Key preview: {api_key[:8]}...")

GEMINI_MODELS = [
    ("v1beta", "gemini-2.0-flash"),
    ("v1beta", "gemini-1.5-flash"),
    ("v1",     "gemini-1.5-flash"),
    ("v1beta", "gemini-1.5-flash-8b"),
]

test_prompt = (
    "Analyze this interview answer for a Software Engineer role:\n"
    "Question: Tell me about yourself.\n"
    "Answer: I am a developer with 3 years of Python and React experience.\n\n"
    "Return ONLY this JSON (no markdown):\n"
    '{"relevance": 80, "depth": 70, "communication": 75, '
    '"feedback": "Good brief intro.", "tips": ["x","y","z"], "hint": "Expand on projects."}'
)

print("\n" + "="*60)
print("Testing Gemini REST API multi-model fallback")
print("="*60)

for version, model in GEMINI_MODELS:
    url = f"https://generativelanguage.googleapis.com/{version}/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": test_prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 512},
    }
    print(f"\n→ Trying {version}/{model} ...")
    try:
        r = requests.post(url, json=payload, timeout=30)
        if r.status_code == 200:
            data = r.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            print(f"  ✅ SUCCESS! Response ({len(text)} chars):")
            print(f"  {text[:300]}")
            break
        else:
            err = r.json().get("error", {})
            print(f"  ❌ HTTP {r.status_code}: {err.get('message', r.text[:100])}")
    except Exception as e:
        print(f"  ❌ Exception: {e}")
else:
    print("\n❌ ALL MODELS FAILED — check API key or network.")
