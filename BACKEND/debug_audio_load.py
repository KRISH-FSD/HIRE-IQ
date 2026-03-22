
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
    # Attempt to load just the duration first
    duration = librosa.get_duration(path=test_file)
    print(f"Success! Duration: {duration:.2f}s")
    
    y, sr = librosa.load(test_file)
    print(f"Full load success! Samples: {len(y)}")
except Exception as e:
    print(f"FAILED to load audio: {str(e)}")
    print("\nTip: This usually means ffmpeg is not installed or not in your PATH.")
