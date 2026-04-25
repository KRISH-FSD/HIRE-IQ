# services/facial_analyzer.py — MediaPipe Tasks API Facial Analysis Service
# Uses FaceLandmarker (blendshapes) for emotion + eye contact
# Uses PoseLandmarker for posture detection

import cv2
import numpy as np
import base64
import os
import traceback
import random
import math

# ── Model file paths ──────────────────────────────────────────
MODELS_DIR     = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
FACE_MODEL_PATH = os.path.join(MODELS_DIR, "face_landmarker.task")
POSE_MODEL_PATH = os.path.join(MODELS_DIR, "pose_landmarker_lite.task")

# ── Import MediaPipe Tasks API ────────────────────────────────
try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision
    MEDIAPIPE_AVAILABLE = True
    print("[FacialAnalyzer] ✅ MediaPipe Tasks API loaded")
except ImportError as e:
    MEDIAPIPE_AVAILABLE = False
    print(f"[FacialAnalyzer] ❌ MediaPipe not available: {e}")


class FacialAnalyzer:
    """Webcam frame analyzer using MediaPipe Tasks API.

    Features:
      - Emotion detection via face blendshapes
      - Eye contact via iris landmark tracking
      - Posture via shoulder/head alignment
    """

    def __init__(self):
        self.face_landmarker = None
        self.pose_landmarker = None
        self.last_good_analysis = {
            "emotion": "neutral",
            "confidence": 62.0,
            "eye_contact": 58.0,
            "looking_at_camera": True,
            "posture_score": 64.0,
        }

        if not MEDIAPIPE_AVAILABLE:
            print("[FacialAnalyzer] Running in simulated mode")
            return

        self._init_face_landmarker()
        self._init_pose_landmarker()

    def _init_face_landmarker(self):
        if not os.path.exists(FACE_MODEL_PATH):
            print(f"[FacialAnalyzer] ❌ Face model not found: {FACE_MODEL_PATH}")
            return
        try:
            options = vision.FaceLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=FACE_MODEL_PATH),
                running_mode=vision.RunningMode.IMAGE,
                num_faces=1,
                output_face_blendshapes=True,
                output_facial_transformation_matrixes=False,
            )
            self.face_landmarker = vision.FaceLandmarker.create_from_options(options)
            print("[FacialAnalyzer] ✅ FaceLandmarker initialized")
        except Exception as e:
            print(f"[FacialAnalyzer] ❌ FaceLandmarker init failed: {e}")

    def _init_pose_landmarker(self):
        if not os.path.exists(POSE_MODEL_PATH):
            print(f"[FacialAnalyzer] ❌ Pose model not found: {POSE_MODEL_PATH}")
            return
        try:
            options = vision.PoseLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=POSE_MODEL_PATH),
                running_mode=vision.RunningMode.IMAGE,
                num_poses=1,
            )
            self.pose_landmarker = vision.PoseLandmarker.create_from_options(options)
            print("[FacialAnalyzer] ✅ PoseLandmarker initialized")
        except Exception as e:
            print(f"[FacialAnalyzer] ❌ PoseLandmarker init failed: {e}")

    # ══════════════════════════════════════════════════════════
    #  FRAME DECODING
    # ══════════════════════════════════════════════════════════

    def decode_frame(self, frame_base64):
        """Decode base64-encoded image to OpenCV frame."""
        try:
            if "," in frame_base64:
                frame_base64 = frame_base64.split(",")[1]
            img_bytes = base64.b64decode(frame_base64)
            np_arr = np.frombuffer(img_bytes, np.uint8)
            return cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        except Exception as e:
            print(f"[FacialAnalyzer] Frame decode error: {e}")
            return None

    # ══════════════════════════════════════════════════════════
    #  EMOTION DETECTION (Face Blendshapes)
    # ══════════════════════════════════════════════════════════

    def _get_blendshape(self, blendshapes, name):
        """Get a blendshape score by name (0.0 to 1.0)."""
        for bs in blendshapes:
            if bs.category_name == name:
                return bs.score
        return 0.0

    def _landmark_bounds(self, landmarks):
        xs = [lm.x for lm in landmarks]
        ys = [lm.y for lm in landmarks]
        return min(xs), max(xs), min(ys), max(ys)

    def _clamp_score(self, score):
        return round(max(0.0, min(100.0, score)), 1)

    def _distance(self, a, b):
        return math.hypot(a.x - b.x, a.y - b.y)

    def _safe_ratio(self, num, den, default=0.0):
        if abs(den) < 1e-6:
            return default
        return num / den

    def _face_metrics(self, landmarks):
        x_min, x_max, y_min, y_max = self._landmark_bounds(landmarks)
        face_width = max(x_max - x_min, 1e-6)
        face_height = max(y_max - y_min, 1e-6)
        face_center_x = (x_min + x_max) / 2
        face_center_y = (y_min + y_max) / 2

        left_eye_outer = landmarks[33]
        left_eye_inner = landmarks[133]
        right_eye_inner = landmarks[362]
        right_eye_outer = landmarks[263]
        left_upper = landmarks[159]
        left_lower = landmarks[145]
        right_upper = landmarks[386]
        right_lower = landmarks[374]
        nose = landmarks[1]
        mouth_left = landmarks[61]
        mouth_right = landmarks[291]
        upper_lip = landmarks[13]
        lower_lip = landmarks[14]

        left_eye_width = max(self._distance(left_eye_outer, left_eye_inner), 1e-6)
        right_eye_width = max(self._distance(right_eye_outer, right_eye_inner), 1e-6)
        left_ear = self._safe_ratio(self._distance(left_upper, left_lower), left_eye_width, 0.0)
        right_ear = self._safe_ratio(self._distance(right_upper, right_lower), right_eye_width, 0.0)
        eye_open_ratio = (left_ear + right_ear) / 2

        eye_mid_y = (left_eye_outer.y + right_eye_outer.y) / 2
        mouth_mid_y = (upper_lip.y + lower_lip.y) / 2
        mouth_width = max(self._distance(mouth_left, mouth_right), 1e-6)

        yaw = abs(nose.x - face_center_x) / face_width
        roll = abs(left_eye_outer.y - right_eye_outer.y) / face_width
        pitch = abs(self._safe_ratio(nose.y - eye_mid_y, mouth_mid_y - eye_mid_y, 0.48) - 0.48)
        mouth_open_ratio = self._safe_ratio(self._distance(upper_lip, lower_lip), mouth_width, 0.0)
        face_area = face_width * face_height
        centeredness = 1.0 - min(
            math.hypot(face_center_x - 0.5, face_center_y - 0.5) / 0.45,
            1.0
        )

        return {
            "face_width": face_width,
            "face_height": face_height,
            "face_area": face_area,
            "face_center_x": face_center_x,
            "face_center_y": face_center_y,
            "eye_open_ratio": eye_open_ratio,
            "yaw": yaw,
            "roll": roll,
            "pitch": pitch,
            "mouth_open_ratio": mouth_open_ratio,
            "centeredness": centeredness,
        }

    def _detection_quality_score(self, face_metrics):
        area_score = min(face_metrics["face_area"] / 0.10, 1.0) * 100
        centered_score = face_metrics["centeredness"] * 100
        eye_open_score = min(max((face_metrics["eye_open_ratio"] - 0.12) / 0.08, 0.0), 1.0) * 100
        return self._clamp_score(area_score * 0.35 + centered_score * 0.35 + eye_open_score * 0.30)

    def _presentation_confidence_score(self, face_metrics, emotion_scores, eye_contact_score, posture_score):
        head_pose_score = self._clamp_score(
            100
            - face_metrics["yaw"] * 240
            - face_metrics["pitch"] * 220
            - face_metrics["roll"] * 300
        )
        eye_open_score = self._clamp_score(
            min(max((face_metrics["eye_open_ratio"] - 0.14) / 0.07, 0.0), 1.0) * 100
        )
        mouth_control_score = self._clamp_score(
            100 - max(face_metrics["mouth_open_ratio"] - 0.10, 0.0) * 260
        )
        expression_score = self._clamp_score(
            emotion_scores.get("confident", 0) * 0.55
            + emotion_scores.get("happy", 0) * 0.20
            + emotion_scores.get("neutral", 0) * 0.15
            + mouth_control_score * 0.10
        )
        detection_quality = self._detection_quality_score(face_metrics)

        return self._clamp_score(
            eye_contact_score * 0.32
            + posture_score * 0.22
            + head_pose_score * 0.18
            + eye_open_score * 0.10
            + expression_score * 0.10
            + detection_quality * 0.08
        )

    def analyze_emotion(self, frame):
        """Analyze emotion using face blendshapes."""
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
                    "confidence": 0.0,
                    "emotion_scores": {},
                    "status": "no_face",
                }

            bs = result.face_blendshapes[0]
            get = lambda name: self._get_blendshape(bs, name)
            face_metrics = self._face_metrics(result.face_landmarks[0]) if result.face_landmarks else None

            # Extract blendshape values
            smile_avg       = (get("mouthSmileLeft") + get("mouthSmileRight")) / 2
            frown_avg       = (get("mouthFrownLeft") + get("mouthFrownRight")) / 2
            brow_down_avg   = (get("browDownLeft") + get("browDownRight")) / 2
            eye_wide_avg    = (get("eyeWideLeft") + get("eyeWideRight")) / 2
            eye_squint_avg  = (get("eyeSquintLeft") + get("eyeSquintRight")) / 2
            mouth_press_avg = (get("mouthPressLeft") + get("mouthPressRight")) / 2
            brow_inner_up   = get("browInnerUp")
            jaw_open        = get("jawOpen")

            # Score each emotion
            scores = {
                "happy": min(100, max(0, smile_avg * 120 - frown_avg * 30)),
                "surprised": min(100, max(0,
                    brow_inner_up * 60 + eye_wide_avg * 50 + jaw_open * 40
                )),
                "nervous": min(100, max(0,
                    frown_avg * 50 + brow_down_avg * 40 +
                    eye_squint_avg * 30 + mouth_press_avg * 20
                )),
                "confident": min(100, max(0,
                    smile_avg * 60 + (1 - frown_avg) * 20 +
                    (1 - brow_down_avg) * 15 - eye_squint_avg * 20
                )),
            }

            # Neutral = low total facial activity
            total_activity = (smile_avg + frown_avg + brow_inner_up +
                              brow_down_avg + eye_wide_avg + jaw_open +
                              eye_squint_avg + mouth_press_avg)
            scores["neutral"] = min(100, max(0, (1 - total_activity / 3) * 80))

            # Normalize to percentages
            total = sum(scores.values())
            if total > 0:
                scores = {k: round((v / total) * 100, 1) for k, v in scores.items()}

            dominant   = max(scores, key=scores.get)
            confidence = scores[dominant]

            return {
                "dominant_emotion": dominant,
                "raw_emotion":     dominant,
                "confidence":      round(confidence, 1),
                "face_metrics":    face_metrics,
                "emotion_scores":  scores,
                "status":          "real",
            }

        except Exception as e:
            print(f"[FacialAnalyzer] Emotion error: {e}")
            traceback.print_exc()
            return self._simulated_emotion()

    # ══════════════════════════════════════════════════════════
    #  EYE CONTACT (Iris Tracking)
    # ══════════════════════════════════════════════════════════

    def analyze_eye_contact(self, frame):
        """Analyze eye contact using iris landmarks."""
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
                    "status": "no_face",
                }

            lm = result.face_landmarks[0]
            face_metrics = self._face_metrics(lm)

            # Iris landmarks: Left center ~468, Right center ~473
            if len(lm) > 473:
                left_ratio  = self._iris_ratio(lm[468], lm[33], lm[133])
                right_ratio = self._iris_ratio(lm[473], lm[263], lm[362])
                avg_ratio   = (left_ratio + right_ratio) / 2

                # Vertical iris tracking (landmarks 468 center, 473 center)
                # Iris landmarks for vertical: 470, 471, 472 etc.
                # Let's use landmark 468 (left center) y-offset relative to eye bounds
                left_v_ratio = self._iris_ratio_vertical(lm[468], lm[159], lm[145])
                right_v_ratio = self._iris_ratio_vertical(lm[473], lm[386], lm[374])
                avg_v_ratio = (left_v_ratio + right_v_ratio) / 2
                v_deviation = abs(avg_v_ratio - 0.5)
                iris_v_score = max(0, min(100, (1 - v_deviation * 5.0) * 100))

                # Good eye contact = iris centered (ratio ~0.4–0.6)
                center_deviation = abs(avg_ratio - 0.5)
                iris_h_score = max(0, min(100, (1 - center_deviation * 4.0) * 100))
                
                iris_score = (iris_h_score * 0.6) + (iris_v_score * 0.4)

                # Vertical gaze adjustment
                nose_tip = lm[1]
                # Less aggressive vertical factor
                vertical_factor = 1.0 - min(abs(nose_tip.y - 0.48) * 1.5, 0.20)
                
                # Head pose multipliers — REDUCED to be less punishing
                head_pose_score = self._clamp_score(
                    100
                    - face_metrics["yaw"] * 180   # was 240
                    - face_metrics["pitch"] * 160 # was 220
                    - face_metrics["roll"] * 200  # was 260
                )
                
                eye_open_score = self._clamp_score(
                    min(max((face_metrics["eye_open_ratio"] - 0.12) / 0.08, 0.0), 1.0) * 100
                )
                
                detection_quality = self._detection_quality_score(face_metrics)
                
                # Balanced score calculation
                score = (
                    iris_score * 0.55
                    + head_pose_score * 0.25
                    + eye_open_score * 0.12
                    + detection_quality * 0.08
                ) * vertical_factor

                return {
                    "eye_contact_score": self._clamp_score(score),
                    "gaze_ratio":        round(avg_ratio, 3),
                    "looking_at_camera": score >= 54, # Reduced threshold slightly
                    "status":            "real",
                }

            x_min, x_max, _, _ = self._landmark_bounds(lm)
            face_center_x = (x_min + x_max) / 2
            nose_tip = lm[1]
            face_width = max(x_max - x_min, 0.001)
            center_offset = abs(nose_tip.x - face_center_x) / face_width
            fallback_score = self._clamp_score(
                100
                - center_offset * 170
                - face_metrics["roll"] * 220
                - face_metrics["pitch"] * 180
            )

            return {
                "eye_contact_score": fallback_score,
                "gaze_ratio": round(center_offset, 3),
                "looking_at_camera": fallback_score >= 58,
                "status": "real",
            }

        except Exception as e:
            print(f"[FacialAnalyzer] Eye contact error: {e}")

        return self._simulated_eye_contact()

    def _iris_ratio(self, iris, corner_a, corner_b):
        """Calculate horizontal iris position between two eye corners."""
        try:
            total_dist = abs(corner_b.x - corner_a.x)
            if total_dist < 0.001:
                return 0.5
            return abs(iris.x - corner_a.x) / total_dist
        except Exception:
            return 0.5

    def _iris_ratio_vertical(self, iris, lid_upper, lid_lower):
        """Calculate vertical iris position between upper and lower lids."""
        try:
            total_dist = abs(lid_lower.y - lid_upper.y)
            if total_dist < 0.001:
                return 0.5
            return abs(iris.y - lid_upper.y) / total_dist
        except Exception:
            return 0.5

    # ══════════════════════════════════════════════════════════
    #  POSTURE DETECTION (Pose Landmarks)
    # ══════════════════════════════════════════════════════════

    def analyze_posture(self, frame):
        """Analyze posture using shoulder/head alignment."""
        if self.pose_landmarker is None or frame is None:
            return self._simulated_posture()

        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = self.pose_landmarker.detect(mp_image)

            if not result.pose_landmarks or len(result.pose_landmarks) == 0:
                return self._face_based_posture(frame)

            lm = result.pose_landmarks[0]
            left_shoulder  = lm[11]
            right_shoulder = lm[12]
            nose           = lm[0]
            left_vis = getattr(left_shoulder, "visibility", 1.0)
            right_vis = getattr(right_shoulder, "visibility", 1.0)
            visibility_score = self._clamp_score(((left_vis + right_vis) / 2) * 100)

            # Shoulder alignment (should be roughly horizontal)
            shoulder_diff  = abs(left_shoulder.y - right_shoulder.y)
            shoulder_score = self._clamp_score(100 - shoulder_diff * 400) # relaxed slightly

            # Head centered over shoulders
            shoulder_mid_x = (left_shoulder.x + right_shoulder.x) / 2
            head_offset    = abs(nose.x - shoulder_mid_x)
            head_score     = self._clamp_score(100 - head_offset * 250)

            # Slouching detection (relative distance between nose and shoulders)
            # A good posture means the head is reasonably high above the shoulders
            shoulder_avg_y = (left_shoulder.y + right_shoulder.y) / 2
            neck_length = shoulder_avg_y - nose.y
            # 0.15 - 0.25 is usually a good range for normalized neck length in webcam view
            slouch_score = self._clamp_score(min(max((neck_length - 0.08) / 0.12, 0.0), 1.0) * 100)

            posture_score = self._clamp_score(
                shoulder_score * 0.35 + head_score * 0.35 + slouch_score * 0.20 + visibility_score * 0.10
            )

            return {
                "posture_score":      posture_score,
                "shoulder_alignment": shoulder_score,
                "head_position":      head_score,
                "status":             "real",
            }

        except Exception as e:
            print(f"[FacialAnalyzer] Posture error: {e}")

        return self._simulated_posture()

    def _face_based_posture(self, frame):
        """Fallback posture estimation using face landmarks when pose fails."""
        if self.face_landmarker is None or frame is None:
            return self._simulated_posture()

        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = self.face_landmarker.detect(mp_image)
            if not result.face_landmarks or len(result.face_landmarks) == 0:
                return {
                    "posture_score": 0.0,
                    "shoulder_alignment": 0.0,
                    "head_position": 0.0,
                    "status": "no_face",
                }

            lm = result.face_landmarks[0]
            left_eye = lm[33]
            right_eye = lm[263]
            nose = lm[1]
            x_min, x_max, _, _ = self._landmark_bounds(lm)

            eye_tilt = abs(left_eye.y - right_eye.y)
            tilt_score = self._clamp_score(100 - eye_tilt * 650)

            face_center_x = (x_min + x_max) / 2
            face_width = max(x_max - x_min, 0.001)
            head_offset = abs(nose.x - face_center_x) / face_width
            head_score = self._clamp_score(100 - head_offset * 180)

            posture_score = self._clamp_score(tilt_score * 0.55 + head_score * 0.45)
            return {
                "posture_score": posture_score,
                "shoulder_alignment": tilt_score,
                "head_position": head_score,
                "status": "real",
            }
        except Exception as e:
            print(f"[FacialAnalyzer] Face-based posture fallback error: {e}")
            return self._simulated_posture()

    # ══════════════════════════════════════════════════════════
    #  FULL ANALYSIS PIPELINE
    # ══════════════════════════════════════════════════════════

    def analyze_frame(self, frame_base64):
        """Full analysis: emotion + eye contact + posture."""
        frame = self.decode_frame(frame_base64)

        if frame is None:
            return {
                "emotion": "neutral", "raw_emotion": "error",
                "confidence": 0.0, "emotion_scores": {},
                "eye_contact": 0.0, "looking_at_camera": False,
                "posture_score": 0.0, "analysis_type": "error",
                "error": "Failed to decode frame",
            }

        emotion     = self.analyze_emotion(frame)
        eye_contact = self.analyze_eye_contact(frame)
        posture     = self.analyze_posture(frame)
        face_metrics = emotion.get("face_metrics")

        statuses = {
            emotion.get("status", "simulated"),
            eye_contact.get("status", "simulated"),
            posture.get("status", "simulated"),
        }
        if "real" in statuses:
            analysis_type = "real"
        elif "no_face" in statuses:
            analysis_type = "no_face"
        else:
            analysis_type = "simulated"

        presence_confidence = emotion["confidence"]
        if face_metrics:
            presence_confidence = self._presentation_confidence_score(
                face_metrics,
                emotion.get("emotion_scores", {}),
                eye_contact["eye_contact_score"],
                posture["posture_score"],
            )

        result = {
            "emotion":           emotion["dominant_emotion"],
            "raw_emotion":       emotion.get("raw_emotion", emotion["dominant_emotion"]),
            "confidence":        presence_confidence,
            "emotion_confidence": emotion["confidence"],
            "emotion_scores":    emotion.get("emotion_scores", {}),
            "eye_contact":       eye_contact["eye_contact_score"],
            "looking_at_camera": eye_contact.get("looking_at_camera", True),
            "posture_score":     posture["posture_score"],
            "analysis_type":     analysis_type,
        }

        if analysis_type == "real":
            self.last_good_analysis.update({
                "emotion": result["emotion"],
                "confidence": result["confidence"],
                "eye_contact": result["eye_contact"],
                "looking_at_camera": result["looking_at_camera"],
                "posture_score": result["posture_score"],
            })
        elif analysis_type == "no_face":
            result.update(self.last_good_analysis)
            result["analysis_type"] = "recovering"
            result["raw_emotion"] = "no_face"

        return result

    # ══════════════════════════════════════════════════════════
    #  SIMULATED FALLBACKS (when MediaPipe unavailable)
    # ══════════════════════════════════════════════════════════

    def _simulated_emotion(self):
        emotions = ["neutral", "confident", "happy", "nervous"]
        weights  = [0.35, 0.30, 0.20, 0.15]
        dominant = random.choices(emotions, weights=weights, k=1)[0]
        return {
            "dominant_emotion": dominant,
            "raw_emotion":      dominant,
            "confidence":       round(random.uniform(55, 95), 1),
            "emotion_scores": {
                "neutral":   round(random.uniform(20, 50), 1),
                "happy":     round(random.uniform(10, 40), 1),
                "surprised": round(random.uniform(0, 15), 1),
                "nervous":   round(random.uniform(0, 20), 1),
                "confident": round(random.uniform(15, 45), 1),
            },
            "status": "simulated",
        }

    def _simulated_eye_contact(self):
        return {
            "eye_contact_score": round(random.uniform(52, 74), 1),
            "gaze_ratio":        0.5,
            "looking_at_camera": True,
            "status":            "simulated",
        }

    def _simulated_posture(self):
        return {
            "posture_score":      round(random.uniform(55, 76), 1),
            "shoulder_alignment": round(random.uniform(55, 78), 1),
            "head_position":      round(random.uniform(52, 74), 1),
            "status":             "simulated",
        }


# ── Singleton instance ────────────────────────────────────────
facial_analyzer = FacialAnalyzer()
