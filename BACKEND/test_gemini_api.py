import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

def test_gemini():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("❌ GEMINI_API_KEY not found in .env")
        return

    print(f"Attempting to connect with API Key: {api_key[:10]}...")
    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel('gemini-1.5-flash-latest')
        response = model.generate_content("Hello, this is a test from HireIQ. Please respond with 'OK' if you can hear me.")
        print(f"✅ Success! Response: {response.text}")
    except Exception as e:
        print(f"❌ Gemini API Error: {str(e)}")

if __name__ == "__main__":
    test_gemini()
