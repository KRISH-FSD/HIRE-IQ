import librosa
import numpy as np
import os
import re
import traceback

class VoiceProcessor:
    def __init__(self):
        # Professional range for human speech (Hz)
        self.min_pitch = 50
        self.max_pitch = 400
        
        # Filler words to track
        self.filler_patterns = [
            r'\b(um|uh|err|ah|like|you know|honestly|basically|actually)\b'
        ]

    def analyze_audio(self, audio_path, transcript=None):
        """
        Analyze audio for pitch, energy, and pace.
        Returns a dict of metrics, or None on error.
        """
        if not os.path.exists(audio_path):
            print(f"[VoiceProcessor] ❌ Audio file not found: {audio_path}")
            return None

        file_size = os.path.getsize(audio_path)
        print(f"[VoiceProcessor] 🎵 Analyzing: {os.path.basename(audio_path)} "
              f"({file_size / 1024:.1f} KB)")

        if file_size < 1000:
            print("[VoiceProcessor] ⚠️  File too small — likely empty/silent recording.")
            return None

        try:
            # Load audio file (16kHz, mono — consistent with Whisper output)
            y, sr = librosa.load(audio_path, sr=None)
            print(f"[VoiceProcessor] ✅ Loaded audio: sr={sr} Hz, "
                  f"duration={len(y)/sr:.1f}s, samples={len(y)}")

            if len(y) / sr < 0.5:
                print("[VoiceProcessor] ⚠️  Audio too short (<0.5s) — skipping analysis.")
                return None

            # 1. Pitch Detection
            pitches, magnitudes = librosa.piptrack(
                y=y, sr=sr, fmin=self.min_pitch, fmax=self.max_pitch
            )
            pitch_values = []
            for t in range(pitches.shape[1]):
                index = magnitudes[:, t].argmax()
                pitch = pitches[index, t]
                if pitch > 0:
                    pitch_values.append(pitch)

            avg_pitch = np.mean(pitch_values) if pitch_values else 0
            pitch_variance = np.std(pitch_values) if pitch_values else 0

            # 2. Energy/Volume Analysis
            rms = librosa.feature.rms(y=y)[0]
            avg_energy = float(np.mean(rms)) * 100  # approx 0-100
            energy_variance = float(np.std(rms))

            # 3. Pace/WPM Analysis
            duration_secs = librosa.get_duration(y=y, sr=sr)
            wpm = 0.0
            if transcript and duration_secs > 0:
                words = len(transcript.split())
                wpm = (words / duration_secs) * 60

            # 4. Emotion Heuristics
            emotion = "neutral"
            if avg_energy > 0.05:
                emotion = "confident" if pitch_variance > 20 else "focused"
            elif avg_energy < 0.02:
                emotion = "nervous"

            # 5. Clarity Score
            clarity = min(95.0, max(40.0, 100.0 - (energy_variance * 500)))

            result = {
                "avg_pitch":        round(float(avg_pitch), 1),
                "energy_score":     round(float(avg_energy), 1),
                "pace_wpm":         round(float(wpm), 1),
                "dominant_emotion": emotion,
                "clarity_score":    round(float(clarity), 1),
                "duration":         round(float(duration_secs), 1),
            }
            print(f"[VoiceProcessor] ✅ Analysis done: {result}")
            return result

        except Exception as e:
            print(f"[VoiceProcessor] ❌ Analysis error: {e}")
            traceback.print_exc()
            return None

    def analyze_fillers(self, transcript):
        """
        Identify filler words and their frequency.
        """
        if not transcript:
            return {"count": 0, "details": []}

        details = []
        total_count = 0

        for pattern in self.filler_patterns:
            matches = re.findall(pattern, transcript, re.I)
            if matches:
                total_count += len(matches)
                counts = {}
                for m in matches:
                    m = m.lower()
                    counts[m] = counts.get(m, 0) + 1
                for word, count in counts.items():
                    details.append({"word": word, "count": count})

        return {"count": total_count, "details": details}


voice_processor = VoiceProcessor()
