import os
import shutil
import subprocess
import sys

def check_ffmpeg():
    print(f"Python Version: {sys.version}")
    print(f"Current Path: {os.getcwd()}")
    print("-" * 30)

    # 1. shutil.which
    which_path = shutil.which("ffmpeg")
    print(f"shutil.which('ffmpeg'): {which_path}")

    # 2. subprocess 'where' (Windows)
    try:
        where_out = subprocess.check_output(["where", "ffmpeg"], text=True)
        print(f"'where ffmpeg' output:\n{where_out.strip()}")
    except Exception as e:
        print(f"'where ffmpeg' failed: {e}")

    # 3. Try to run it
    try:
        ver_out = subprocess.check_output(["ffmpeg", "-version"], text=True, stderr=subprocess.STDOUT)
        print(f"ffmpeg -version first line:\n{ver_out.splitlines()[0]}")
    except Exception as e:
        print(f"ffmpeg -version failed: {e}")

if __name__ == "__main__":
    check_ffmpeg()
