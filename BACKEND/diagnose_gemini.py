import google.generativeai as genai
import os
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

print(f"Library Version: {genai.__version__}")
print(f"API Key Length: {len(api_key) if api_key else 'None'}")

if not api_key:
    print("❌ No API Key found")
else:
    genai.configure(api_key=api_key)
    try:
        print("\nListing all accessible models:")
        for m in genai.list_models():
            print(f"- {m.name} (Methods: {m.supported_generation_methods})")
    except Exception as e:
        print(f"❌ Error listing models: {e}")
