import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("❌ ERROR: GEMINI_API_KEY not found in .env file!")
else:
    try:
        genai.configure(api_key=api_key)
        
        print("🔍 Checking available models for your API key...")
        available_models = []
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                available_models.append(m.name)
                print(f"✅ Found model: {m.name}")

        if not available_models:
            print("❌ No generative models found for this API key.")
        else:
            # Try to find a flash or pro model in the list
            target_model = next((m for m in available_models if "gemini-1.5-flash-latest" in m), None)
            if not target_model:
                target_model = next((m for m in available_models if "gemini-1.5-flash" in m), available_models[0])
            
            print(f"\n💡 Attempting test with: {target_model}")
            model = genai.GenerativeModel(target_model)
            response = model.generate_content("Hello! Are you working?")
            
            print("\n✨ AI RESPONSE:")
            print(f"--- {response.text.strip()} ---")
            print("\n✅ SUCCESS!")

    except Exception as e:
        print(f"\n❌ Error Details: {e}")
