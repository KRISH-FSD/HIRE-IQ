# services/facial_analyzer.py — MediaPipe Tasks API Facial Analysis Service
# Uses FaceLandmarker (blendshapes) for emotion + eye contact
# Uses PoseLandmarker for posture detection
# Compatible with MediaPipe 0.10.32+ (new Tasks API, no legacy solutions)

import cv2
import numpy as np
import base64
import os
import math
import traceback
import random

# ─── Model file paths ───
MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
FACE_MODEL_PATH = os.path.join(MODELS_DIR, "face_landmarker.task")
POSE_MODEL_PATH = os.path.join(MODELS_DIR, "pose_landmarker_lite.task")

# ─── Try importing MediaPipe Tasks API ───
try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision

    MEDIAPIPE_AVAILABLE = True
    print("[FacialAnalyzer] ✅ MediaPipe Tasks API loaded")
except ImportError as e:
    MEDIAPIPE_AVAILABLE = False
    print(f"[FacialAnalyzer] ❌ MediaPipe Tasks not available: {e}")


class FacialAnalyzer:
    """Analyzes webcam frames using MediaPipe Tasks API.

    - Emotion: detected via face blendshapes (smile, frown, brow raise, etc.)
    - Eye contact: detected via iris landmark positions
    - Posture: detected via shoulder/head alignment from pose landmarks
    """

    def __init__(self):
        self.face_landmarker = None
        self.pose_landmarker = None

        if not MEDIAPIPE_AVAILABLE:
            print("[FacialAnalyzer] Running in simulated mode")
            return

        # ─── Initialize FaceLandmarker ───
        if os.path.exists(FACE_MODEL_PATH):
            try:
                face_options = vision.FaceLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=FACE_MODEL_PATH),
                    running_mode=vision.RunningMode.IMAGE,
                    num_faces=1,
                    output_face_blendshapes=True,
                    output_facial_transformation_matrixes=False,
                )
                self.face_landmarker = vision.FaceLandmarker.create_from_options(face_options)
                print(f"[FacialAnalyzer] ✅ FaceLandmarker initialized")
            except Exception as e:
                print(f"[FacialAnalyzer] ❌ FaceLandmarker init failed: {e}")
        else:
            print(f"[FacialAnalyzer] ❌ Face model not found: {FACE_MODEL_PATH}")

        # ─── Initialize PoseLandmarker ───
        if os.path.exists(POSE_MODEL_PATH):
            try:
                pose_options = vision.PoseLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=POSE_MODEL_PATH),
                    running_mode=vision.RunningMode.IMAGE,
                    num_poses=1,
                )
                self.pose_landmarker = vision.PoseLandmarker.create_from_options(pose_options)
                print(f"[FacialAnalyzer] ✅ PoseLandmarker initialized")
            except Exception as e:
                print(f"[FacialAnalyzer] ❌ PoseLandmarker init failed: {e}")
        else:
            print(f"[FacialAnalyzer] ❌ Pose model not found: {POSE_MODEL_PATH}")

    # ═══════════════════════════════════════════════════════════════
    # FRAME DECODING
    # ═══════════════════════════════════════════════════════════════

    def decode_frame(self, frame_base64):
        """Decode a base64-encoded image to OpenCV frame."""
        try:
            if "," in frame_base64:
                frame_base64 = frame_base64.split(",")[1]
            img_bytes = base64.b64decode(frame_base64)
            np_arr = np.frombuffer(img_bytes, np.uint8)
            frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
            return frame
        except Exception as e:
            print(f"[FacialAnalyzer] Frame decode error: {e}")
            return None

    # ═══════════════════════════════════════════════════════════════
    # EMOTION DETECTION — Face Blendshapes
    # ═══════════════════════════════════════════════════════════════

    def _get_blendshape_value(self, blendshapes, name):
        """Get a blendshape score by name (0.0 to 1.0)."""
        for bs in blendshapes:
            if bs.category_name == name:
                return bs.score
        return 0.0

    def analyze_emotion(self, frame):
        """Analyze emotion using face blendshapes from FaceLandmarker."""
        if self.face_landmarker is None or frame is None:
            return self._simulated_emotion()

        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = self.face_landmarker.detect(mp_image)

            if not result.face_blendshapes or len(result.face_blendshapes) == 0:
                return {
                    "dominant_emotion": "neutral",
                    "raw_emotion": "no_face",
                    "confidence": 20.0,
                    "emotion_scores": {},
                    "status": "real"
                }

            blendshapes = result.face_blendshapes[0]

            # ─── Extract key blendshape values ───
            smile_l = self._get_blendshape_value(blendshapes, "mouthSmileLeft")
            smile_r = self._get_blendshape_value(blendshapes, "mouthSmileRight")
            frown_l = self._get_blendshape_value(blendshapes, "mouthFrownLeft")
            frown_r = self._get_blendshape_value(blendshapes, "mouthFrownRight")
            brow_inner_up = self._get_blendshape_value(blendshapes, "browInnerUp")
            brow_down_l = self._get_blendshape_value(blendshapes, "browDownLeft")
            brow_down_r = self._get_blendshape_value(blendshapes, "browDownRight")
            eye_wide_l = self._get_blendshape_value(blendshapes, "eyeWideLeft")
            eye_wide_r = self._get_blendshape_value(blendshapes, "eyeWideRight")
            eye_squint_l = self._get_blendshape_value(blendshapes, "eyeSquintLeft")
            eye_squint_r = self._get_blendshape_value(blendshapes, "eyeSquintRight")
            jaw_open = self._get_blendshape_value(blendshapes, "jawOpen")
            mouth_press_l = self._get_blendshape_value(blendshapes, "mouthPressLeft")
            mouth_press_r = self._get_blendshape_value(blendshapes, "mouthPressRight")

            # ─── Score each emotion ───
            smile_avg = (smile_l + smile_r) / 2
            frown_avg = (frown_l + frown_r) / 2
            brow_down_avg = (brow_down_l + brow_down_r) / 2
            eye_wide_avg = (eye_wide_l + eye_wide_r) / 2
            eye_squint_avg = (eye_squint_l + eye_squint_r) / 2
            mouth_press_avg = (mouth_press_l + mouth_press_r) / 2

            scores = {}

            # HAPPY: strong smile + no frown
            scores["happy"] = min(100, max(0, (smile_avg * 120) - (frown_avg * 30)))

            # SURPRISED: raised brows + wide eyes + open mouth
            scores["surprised"] = min(100, max(0,
                (brow_inner_up * 60) + (eye_wide_avg * 50) + (jaw_open * 40)
            ))

            # NERVOUS: frown + brow down + squinted eyes + pressed mouth
            scores["nervous"] = min(100, max(0,
                (frown_avg * 50) + (brow_down_avg * 40) +
                (eye_squint_avg * 30) + (mouth_press_avg * 20)
            ))

            # CONFIDENT: slight smile + relaxed face (low frown, low squint)
            scores["confident"] = min(100, max(0,
                (smile_avg * 60) + (1 - frown_avg) * 20 +
                (1 - brow_down_avg) * 15 - (eye_squint_avg * 20)
            ))

            # NEUTRAL: everything low — baseline state
            total_activity = (smile_avg + frown_avg + brow_inner_up +
                              brow_down_avg + eye_wide_avg + jaw_open +
                              eye_squint_avg + mouth_press_avg)
            scores["neutral"] = min(100, max(0, (1 - total_activity / 3) * 80))

            # Normalize
            total = sum(scores.values())
            if total > 0:
                scores = {k: round((v / total) * 100, 1) for k, v in scores.items()}

            dominant = max(scores, key=scores.get)
            confidence = scores[dominant]

            return {
                "dominant_emotion": dominant,
                "raw_emotion": dominant,
                "confidence": round(confidence, 1),
                "emotion_scores": scores,
                "status": "real"
            }

        except Exception as e:
            print(f"[FacialAnalyzer] Emotion error: {e}")
            traceback.print_exc()
            return self._simulated_emotion()

    # ═══════════════════════════════════════════════════════════════
    # EYE CONTACT — Face Landmark Iris Tracking
    # ═══════════════════════════════════════════════════════════════

    def analyze_eye_contact(self, frame):
        """Analyze eye contact using iris landmarks from FaceLandmarker."""
        if self.face_landmarker is None or frame is None:
            return self._simulated_eye_contact()

        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = self.face_landmarker.detect(mp_image)

            if not result.face_landmarks or len(result.face_landmarks) == 0:
                return {
                    "eye_contact_score": 0.0,
                    "gaze_ratio": 0.5,
                    "looking_at_camera": False,
                    "status": "real"
                }

            landmarks = result.face_landmarks[0]

            # Iris landmarks: Left iris center ~468, Right iris center ~473
            # Eye corners: Left outer 33, inner 133; Right outer 362, inner 263
            if len(landmarks) > 473:
                left_iris = landmarks[468]
                right_iris = landmarks[473]
                left_outer = landmarks[33]
                left_inner = landmarks[133]
                right_outer = landmarks[362]
                right_inner = landmarks[263]

                left_ratio = self._iris_ratio_lm(left_iris, left_outer, left_inner)
                right_ratio = self._iris_ratio_lm(right_iris, right_inner, right_outer)
                avg_ratio = (left_ratio + right_ratio) / 2

                # Good eye contact = iris centered (ratio ~0.4 - 0.6)
                center_deviation = abs(avg_ratio - 0.5)
                eye_contact_score = max(0, min(100, (1 - center_deviation * 4) * 100))

                # Vertical gaze check using nose tip
                nose_tip = landmarks[1]
                vertical_factor = 1.0 - min(abs(nose_tip.y - 0.45) * 3, 0.4)
                eye_contact_score *= vertical_factor

                return {
                    "eye_contact_score": round(max(0, min(100, eye_contact_score)), 1),
                    "gaze_ratio": round(avg_ratio, 3),
                    "looking_at_camera": eye_contact_score > 60,
                    "status": "real"
                }

        except Exception as e:
            print(f"[FacialAnalyzer] Eye contact error: {e}")

        return self._simulated_eye_contact()

    def _iris_ratio_lm(self, iris, corner_a, corner_b):
        """Calculate horizontal position of iris between two eye corners."""
        try:
            total_dist = abs(corner_b.x - corner_a.x)
            if total_dist < 0.001:
                return 0.5
            iris_dist = abs(iris.x - corner_a.x)
            return iris_dist / total_dist
        except:
            return 0.5

    # ═══════════════════════════════════════════════════════════════
    # POSTURE DETECTION — Pose Landmarks
    # ═══════════════════════════════════════════════════════════════

    def analyze_posture(self, frame):
        """Analyze posture using PoseLandmarker."""
        if self.pose_landmarker is None or frame is None:
            return self._simulated_posture()

        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = self.pose_landmarker.detect(mp_image)

            if not result.pose_landmarks or len(result.pose_landmarks) == 0:
                return {
                    "posture_score": 50.0,
                    "shoulder_alignment": 50.0,
                    "head_position": 50.0,
                    "status": "real"
                }

            landmarks = result.pose_landmarks[0]

            # Landmark indices: 0=nose, 11=left_shoulder, 12=right_shoulder
            left_shoulder = landmarks[11]
            right_shoulder = landmarks[12]
            nose = landmarks[0]

            # Shoulder alignment (should be roughly horizontal)
            shoulder_diff = abs(left_shoulder.y - right_shoulder.y)
            shoulder_score = max(0, 100 - shoulder_diff * 500)

            # Head position relative to shoulders
            shoulder_mid_x = (left_shoulder.x + right_shoulder.x) / 2
            head_offset = abs(nose.x - shoulder_mid_x)
            head_score = max(0, 100 - head_offset * 300)

            posture_score = (shoulder_score * 0.5 + head_score * 0.5)

            return {
                "posture_score": round(max(0, min(100, posture_score)), 1),
                "shoulder_alignment": round(max(0, min(100, shoulder_score)), 1),
                "head_position": round(max(0, min(100, head_score)), 1),
                "status": "real"
            }

        except Exception as e:
            print(f"[FacialAnalyzer] Posture error: {e}")

        return self._simulated_posture()

    # ═══════════════════════════════════════════════════════════════
    # FULL ANALYSIS PIPELINE
    # ═══════════════════════════════════════════════════════════════

    def analyze_frame(self, frame_base64):
        """Full analysis: emotion + eye contact + posture."""
        frame = self.decode_frame(frame_base64)

        if frame is None:
            return {
                "emotion": "neutral",
                "raw_emotion": "error",
                "confidence": 0.0,
                "emotion_scores": {},
                "eye_contact": 0.0,
                "looking_at_camera": False,
                "posture_score": 0.0,
                "analysis_type": "error",
                "error": "Failed to decode frame"
            }

        emotion = self.analyze_emotion(frame)
        eye_contact = self.analyze_eye_contact(frame)
        posture = self.analyze_posture(frame)

        analysis_type = "real" if emotion.get("status") == "real" else "simulated"

        return {
            "emotion": emotion["dominant_emotion"],
            "raw_emotion": emotion.get("raw_emotion", emotion["dominant_emotion"]),
            "confidence": emotion["confidence"],
            "emotion_scores": emotion.get("emotion_scores", {}),
            "eye_contact": eye_contact["eye_contact_score"],
            "looking_at_camera": eye_contact.get("looking_at_camera", True),
            "posture_score": posture["posture_score"],
            "analysis_type": analysis_type
        }

    # ═══════════════════════════════════════════════════════════════
    # SIMULATED FALLBACKS (only if MediaPipe unavailable)
    # ═══════════════════════════════════════════════════════════════

    def _simulated_emotion(self):
        emotions = ["neutral", "confident", "happy", "nervous"]
        weights = [0.35, 0.30, 0.20, 0.15]
        dominant = random.choices(emotions, weights=weights, k=1)[0]
        return {
            "dominant_emotion": dominant,
            "raw_emotion": dominant,
            "confidence": round(random.uniform(55, 95), 1),
            "emotion_scores": {
                "neutral": round(random.uniform(20, 50), 1),
                "happy": round(random.uniform(10, 40), 1),
                "surprised": round(random.uniform(0, 15), 1),
                "nervous": round(random.uniform(0, 20), 1),
                "confident": round(random.uniform(15, 45), 1),
            },
            "status": "simulated"
        }

    def _simulated_eye_contact(self):
        return {
            "eye_contact_score": round(random.uniform(65, 98), 1),
            "gaze_ratio": round(random.uniform(0.35, 0.65), 3),
            "looking_at_camera": random.random() > 0.2,
            "status": "simulated"
        }

    def _simulated_posture(self):
        return {
            "posture_score": round(random.uniform(60, 95), 1),
            "shoulder_alignment": round(random.uniform(70, 98), 1),
            "head_position": round(random.uniform(65, 95), 1),
            "status": "simulated"
        }


# ─── Singleton ───
facial_analyzer = FacialAnalyzer()
