import os
import subprocess

def check_ffmpeg():
    print("--- Checking ffmpeg ---")
    try:
        result = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True)
        print("✅ ffmpeg is installed and in PATH.")
        print(f"Details: {result.stdout.splitlines()[0]}")
    except FileNotFoundError:
        print("❌ ffmpeg NOT found in PATH.")
        
    print("\n--- Checking PATH environment variable ---")
    path = os.environ.get("PATH", "")
    for p in path.split(os.pathsep):
        if "ffmpeg" in p.lower():
            print(f"🔍 Found 'ffmpeg' in PATH entry: {p}")
            if os.path.exists(os.path.join(p, "ffmpeg.exe")):
                print(f"   ✅ ffmpeg.exe EXISTS in this folder.")
            else:
                print(f"   ❌ ffmpeg.exe MISSING in this folder.")

if __name__ == "__main__":
    check_ffmpeg()
