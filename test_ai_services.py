import sys
import os

# Add services directory to path
sys.path.append(os.path.join(os.getcwd(), 'BACKEND'))

try:
    from services.voice_processor import voice_processor
    from services.whisper_service import whisper_service
    from services.anthropic_service import anthropic_service
    
    print("✅ All services imported successfully.")
    
    # Test Filler words
    test_transcript = "I am uh very excited but um I think actually it is good."
    fillers = voice_processor.analyze_fillers(test_transcript)
    print(f"✅ Filler Analysis: Found {fillers['count']} fillers.")
    
    # Test LLM Fallback (if no key)
    res = anthropic_service.analyze_answer("Test prompt")
    print(f"✅ LLM Service: Returned {res['relevance']}% relevance (fallback/real).")

except Exception as e:
    print(f"❌ Service Validation Failed: {str(e)}")
