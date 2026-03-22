import os
from dotenv import load_dotenv
import requests
import json

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

with open('probe_output.txt', 'w') as f:
    for version in ['v1', 'v1beta']:
        url = f"https://generativelanguage.googleapis.com/{version}/models?key={api_key}"
        f.write(f"--- Checking {version} ---\n")
        r = requests.get(url)
        if r.status_code == 200:
            models = r.json().get('models', [])
            for m in models:
                if 'flash' in m.get('name', '').lower() and 'generateContent' in m.get('supportedGenerationMethods', []):
                    f.write(f"Found match: {m['name']}\n")
        else:
            f.write(f"Error {r.status_code}: {r.text}\n")
