
import librosa
import os
import sys

# Test file
audio_dir = r"e:\MINI PROJECT\HIREIQ\BACKEND\uploads\audio"
files = [f for f in os.listdir(audio_dir) if f.endswith(".webm")]

if not files:
    print("No audio files found to test.")
    sys.exit(1)

test_file = os.path.join(audio_dir, files[0])
print(f"Testing with: {test_file}")

try:
    print("Attempting to load audio with librosa...")
    y, sr = librosa.load(test_file)
    print(f"Success! Duration: {librosa.get_duration(y=y, sr=sr):.2f}s")
except Exception as e:
    print(f"FAILED to load audio: {str(e)}")
    print("\nTip: This usually means ffmpeg is not installed or not in your PATH.")

print("\n--- Testing Whisper Service ---")
try:
    # Set up paths
    sys.path.append(r"e:\MINI PROJECT\HIREIQ\BACKEND")
    from services.whisper_service import whisper_service
    
    print("Attempting to transcribe...")
    text = whisper_service.transcribe(test_file)
    print(f"Transcription result: '{text}'")
except Exception as e:
    print(f"FAILED to transcribe: {str(e)}")
