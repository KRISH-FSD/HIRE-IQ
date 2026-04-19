import os
import traceback
from groq import Groq

class WhisperService:
    def __init__(self):
        # Local model details
        self.model_size = os.getenv("WHISPER_MODEL", "base")
        self._local_model = None
        self.device = "cuda" if os.getenv("USE_GPU", "false").lower() == "true" else "cpu"
        self.compute_type = "int8" if self.device == "cpu" else "float16"
        
        # Cloud Engine details (Groq)
        self.provider = os.getenv("WHISPER_PROVIDER", "local").lower()
        self.groq_api_key = os.getenv("GROQ_API_KEY", "")
        self._groq_client = None

        if self.provider == "groq" and self.groq_api_key:
            try:
                self._groq_client = Groq(api_key=self.groq_api_key)
                print("[WhisperService] ⚡ Groq Cloud client initialized successfully.")
            except Exception as e:
                print(f"[WhisperService] ❌ Failed to initialize Groq client: {e}")
                self.provider = "local" # Fallback

    @property
    def local_model(self):
        if self._local_model is None:
            print(f"[WhisperService] Loading local faster-whisper '{self.model_size}' model on {self.device} (compute_type: {self.compute_type})...")
            from faster_whisper import WhisperModel
            self._local_model = WhisperModel(self.model_size, device=self.device, compute_type=self.compute_type)
            print(f"[WhisperService] ✅ Local faster-whisper model loaded.")
        return self._local_model

    def _transcribe_groq(self, audio_path: str) -> str:
        """Sub-second transcription using Groq."""
        print(f"[WhisperService] ⚡ Sending to Groq API: {os.path.basename(audio_path)}")
        try:
            with open(audio_path, "rb") as file:
                transcription = self._groq_client.audio.transcriptions.create(
                    file=(os.path.basename(audio_path), file.read()),
                    model="whisper-large-v3", # Groq's high speed model
                    response_format="text",
                    language="en"
                )
            # groq library returns a string directly if response_format="text"
            text = transcription.strip()
            print(f"[WhisperService] ⚡ ✅ Groq Transcription success ({len(text.split())} words)")
            return text
        except Exception as e:
            print(f"[WhisperService] ❌ Groq Transcription failed: {e}. Falling back to local.")
            return None # Return None to trigger fallback

    def _transcribe_local(self, audio_path: str) -> str:
        """Fast transcription using faster-whisper."""
        print(f"[WhisperService] 💻 Running local transcription (faster-whisper) on {self.device}...")
        try:
            segments, info = self.local_model.transcribe(audio_path, beam_size=5, language="en")
            transcript = " ".join([segment.text for segment in segments]).strip()
            print(f"[WhisperService] 💻 ✅ Local Transcription success ({len(transcript.split())} words)")
            return transcript
        except Exception as e:
            print(f"[WhisperService] ❌ Local Transcription error: {e}")
            traceback.print_exc()
            return ""

    def transcribe(self, audio_path: str) -> str:
        """
        Transcribe audio to text.
        Routes to Groq if configured, falls back to local faster-whisper if Groq fails or is not enabled.
        """
        if not audio_path or not os.path.exists(audio_path):
            print(f"[WhisperService] ❌ File not found: {audio_path}")
            return ""

        file_size_kb = os.path.getsize(audio_path) / 1024
        print(f"[WhisperService] 🎙️ Audio ready: {os.path.basename(audio_path)} ({file_size_kb:.1f} KB)")

        if file_size_kb < 1:
            print("[WhisperService] ⚠️ File too small — skipping transcription.")
            return ""

        # Attempt Cloud
        if self.provider == "groq" and self._groq_client:
            transcript = self._transcribe_groq(audio_path)
            if transcript is not None:
                return transcript

        # Fallback / Local Attempt
        return self._transcribe_local(audio_path)

whisper_service = WhisperService()
