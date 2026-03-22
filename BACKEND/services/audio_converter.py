# services/audio_converter.py — Convert browser audio (.webm/.ogg) to .wav
# Uses pydub which delegates to ffmpeg for format conversion.

import os
import subprocess
import shutil
import traceback


def _ffmpeg_available():
    """Check if ffmpeg is accessible on PATH."""
    available = shutil.which("ffmpeg") is not None
    if not available:
        print("\n" + "!" * 40)
        print("  🚨 FFMPEG NOT FOUND BY SHUTIL.WHICH   ")
        print("!" * 40 + "\n")
    return available


def convert_to_wav(input_path: str) -> str | None:
    """
    Convert an audio file (any format, e.g. .webm) to a 16kHz mono .wav file.
    The original file is deleted after a successful conversion.

    Args:
        input_path: Absolute path to the input audio file.

    Returns:
        Absolute path to the converted .wav file, or None on failure.
    """
    if not os.path.exists(input_path):
        print(f"[AudioConverter] ❌ Input file not found: {input_path}")
        return None

    # Build output path — same dir, same name, .wav extension
    base, _ = os.path.splitext(input_path)
    output_path = base + ".wav"

    # ── Strategy 1: ffmpeg subprocess (fastest, most reliable) ──────────
    if _ffmpeg_available():
        try:
            result = subprocess.run(
                [
                    "ffmpeg",
                    "-y",               # overwrite output without asking
                    "-i", input_path,   # input file
                    "-ar", "16000",     # 16 kHz sample rate (Whisper optimal)
                    "-ac", "1",         # mono channel
                    "-sample_fmt", "s16",  # 16-bit PCM
                    output_path,
                ],
                check=True,
                capture_output=True,
                text=True,
                timeout=30,
            )
            _cleanup_original(input_path, output_path)
            print(f"[AudioConverter] ✅ ffmpeg converted → {output_path}")
            return output_path
        except subprocess.CalledProcessError as e:
            print(f"[AudioConverter] ❌ ffmpeg error: {e.stderr[:300]}")
        except subprocess.TimeoutExpired:
            print("[AudioConverter] ❌ ffmpeg timed out after 30s")
        except Exception as e:
            print(f"[AudioConverter] ❌ ffmpeg unexpected error: {e}")

    # ── Strategy 2: pydub (Python fallback, also needs ffmpeg internally) ──
    try:
        from pydub import AudioSegment

        audio = AudioSegment.from_file(input_path)
        audio = audio.set_frame_rate(16000).set_channels(1).set_sample_width(2)
        audio.export(output_path, format="wav")
        _cleanup_original(input_path, output_path)
        print(f"[AudioConverter] ✅ pydub converted → {output_path}")
        return output_path
    except ImportError:
        print("[AudioConverter] ⚠️ pydub not installed. Run: pip install pydub")
    except Exception as e:
        print(f"[AudioConverter] ❌ pydub error: {e}")
        traceback.print_exc()

    # ── Fallback: return original (Whisper may still succeed with ffmpeg in PATH) ──
    print(f"[AudioConverter] ⚠️ No conversion possible. Returning original: {input_path}")
    return input_path


def _cleanup_original(input_path: str, output_path: str):
    """Delete the original file only if conversion produced a different file."""
    if input_path != output_path and os.path.exists(input_path):
        try:
            os.remove(input_path)
            print(f"[AudioConverter] 🗑️ Removed original: {os.path.basename(input_path)}")
        except OSError as e:
            print(f"[AudioConverter] ⚠️ Could not remove original: {e}")


def get_audio_info(audio_path: str) -> dict:
    """Return basic info about an audio file (duration, sample rate, channels)."""
    if not os.path.exists(audio_path):
        return {}
    try:
        import librosa
        y, sr = librosa.load(audio_path, sr=None)
        return {
            "sample_rate": sr,
            "channels": 1,  # librosa always mono
            "duration_secs": round(len(y) / sr, 2),
        }
    except Exception as e:
        print(f"[AudioConverter] Could not get audio info: {e}")
        return {}
