import os
import requests
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

def test_rest(version, model):
    url = f"https://generativelanguage.googleapis.com/{version}/models/{model}:generateContent?key={api_key}"
    payload = {"contents": [{"parts": [{"text": "Hello"}]}]}
    r = requests.post(url, json=payload)
    print(f"Testing {version} {model}: {r.status_code}")
    if r.status_code != 200:
        print(f"  Error: {r.text}")

test_rest("v1beta", "gemini-1.5-flash")
test_rest("v1", "gemini-1.5-flash")
test_rest("v1beta", "gemini-1.5-flash-latest")
