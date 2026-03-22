import whisper
import os
import torch
import traceback

class WhisperService:
    def __init__(self):
        # 'base' balances speed and accuracy. Options: tiny, base, small, medium, large
        self.model_type = os.getenv("WHISPER_MODEL", "base")
        self._model = None
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        # e.g. "en" reduces mis-hearing for English interviews; empty = auto-detect
        _lang = os.getenv("WHISPER_LANGUAGE", "en").strip()
        self.language = _lang if _lang else None

    @property
    def model(self):
        if self._model is None:
            print(f"[WhisperService] Loading Whisper '{self.model_type}' model "
                  f"on {self.device} ...")
            self._model = whisper.load_model(self.model_type, device=self.device)
            print(f"[WhisperService] ✅ Whisper model loaded.")
        return self._model

    def transcribe(self, audio_path: str) -> str:
        """
        Transcribe a .wav file to text using OpenAI Whisper.
        Returns the transcript string (may be empty on failure).
        """
        if not os.path.exists(audio_path):
            print(f"[WhisperService] ❌ File not found: {audio_path}")
            return ""

        file_size_kb = os.path.getsize(audio_path) / 1024
        print(f"[WhisperService] 🎙️ Transcribing: {os.path.basename(audio_path)} "
              f"({file_size_kb:.1f} KB) on {self.device}")

        if file_size_kb < 1:
            print("[WhisperService] ⚠️  File too small — skipping transcription.")
            return ""

        try:
            kwargs = {"fp16": False}
            if self.language:
                kwargs["language"] = self.language
            result = self.model.transcribe(audio_path, **kwargs)
            transcript = result.get("text", "").strip()
            print(f"[WhisperService] ✅ Transcript ({len(transcript.split())} words): "
                  f"{transcript[:100]}...")
            return transcript
        except Exception as e:
            print(f"[WhisperService] ❌ Transcription error: {e}")
            traceback.print_exc()
            return ""

whisper_service = WhisperService()
