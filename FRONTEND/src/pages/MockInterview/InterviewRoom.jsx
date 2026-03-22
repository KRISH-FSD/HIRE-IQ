import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import Webcam from "react-webcam";
import { io } from "socket.io-client";
import {
    Meh, User, Smile, AlertCircle, AlertOctagon,
    Eye, Timer, FileText, Check, AlertTriangle,
    ArrowRight, Trophy, Mic, Square, BarChart3,
    Target, Activity
} from "lucide-react";
import { startSession, submitAnswer, endSession } from "../../services/interviewApi";
import Navbar from "../../components/Navbar/Navbar";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewRoom.css";

const SOCKET_URL = "http://localhost:5000";

const InterviewRoom = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();
    const { isLightMode } = useTheme();
    const { role, difficulty, numQuestions, feedbackStyle } = location.state || {};

    // Refs
    const webcamRef = useRef(null);
    const socketRef = useRef(null);
    const frameIntervalRef = useRef(null);
    const timerRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const audioContextRef = useRef(null);
    const analyserRef = useRef(null);
    const animationFrameRef = useRef(null);
    const waveformSmoothRef = useRef(null);

    const VIS_BAR_COUNT = 12;

    // Session state
    const [sessionId, setSessionId] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Answer state
    const [isRecording, setIsRecording] = useState(false);
    const [answering, setAnswering] = useState(false);
    const [answerSubmitted, setAnswerSubmitted] = useState(false);
    const [currentFeedback, setCurrentFeedback] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Timer
    const [timeLeft, setTimeLeft] = useState(120);

    // Live facial analysis (from Socket.IO)
    const [liveEmotion, setLiveEmotion] = useState("neutral");
    const [liveConfidence, setLiveConfidence] = useState(75);
    const [liveEyeContact, setLiveEyeContact] = useState(85);
    const [livePosture, setLivePosture] = useState(80);
    const [lookingAtCamera, setLookingAtCamera] = useState(true);
    const [emotionHistory, setEmotionHistory] = useState([]);
    const [analysisType, setAnalysisType] = useState("connecting...");

    // Live voice stats (placeholder for Phase 3)
    const [liveWpm, setLiveWpm] = useState(0);
    const [liveFillers, setLiveFillers] = useState(0);
    const [audioWaveform, setAudioWaveform] = useState(() =>
        Array(VIS_BAR_COUNT).fill(0.06)
    );

    // Connection status
    const [socketConnected, setSocketConnected] = useState(false);
    const [ending, setEnding] = useState(false);
    const [webcamReady, setWebcamReady] = useState(false);

    // ─── Socket.IO Connection ───
    useEffect(() => {
        const socket = io(SOCKET_URL, {
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: 5,
        });
        socketRef.current = socket;

        socket.on("connect", () => {
            console.log("[Socket.IO] Connected:", socket.id);
            setSocketConnected(true);
        });

        socket.on("disconnect", () => {
            console.log("[Socket.IO] Disconnected");
            setSocketConnected(false);
        });

        socket.on("connected", (data) => {
            console.log("[Socket.IO] Server says:", data.message);
        });

        // Handle emotion results from backend
        socket.on("emotion_result", (data) => {
            setLiveEmotion(data.emotion || "neutral");
            setLiveConfidence(Math.round(data.confidence || 50));
            setLiveEyeContact(Math.round(data.eye_contact || 70));
            setLivePosture(Math.round(data.posture_score || 70));
            setLookingAtCamera(data.looking_at_camera !== false);
            setAnalysisType(data.analysis_type || "simulated");

            // Add to emotion history timeline
            setEmotionHistory((prev) => [
                ...prev,
                {
                    time: new Date().toISOString(),
                    emotion: data.emotion,
                    confidence: data.confidence,
                    eye_contact: data.eye_contact,
                },
            ]);
        });

        // Handle live voice feedback
        socket.on("live_feedback", (data) => {
            setLiveWpm(Math.round(data.pace || 0));
            setLiveFillers((prev) => prev + (data.filler_count || 0));
        });

        return () => {
            socket.disconnect();
            if (audioContextRef.current) audioContextRef.current.close();
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        };
    }, []);

    // ─── Initialize Session ───
    useEffect(() => {
        if (!role || !isAuthenticated) {
            navigate("/interview");
            return;
        }

        const init = async () => {
            try {
                const data = await startSession(role, difficulty, numQuestions, feedbackStyle);
                setSessionId(data.session_id);
                setQuestions(data.questions);
                setTimeLeft(data.questions[0]?.time_limit || 120);
                setLoading(false);
            } catch {
                setError("Failed to start session. Make sure the Flask server is running.");
                setLoading(false);
            }
        };
        init();
    }, [role, difficulty, numQuestions, feedbackStyle, isAuthenticated, navigate]);

    // ─── Webcam Frame Capture (every 3 seconds) ───
    const startFrameCapture = useCallback(() => {
        if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);

        frameIntervalRef.current = setInterval(() => {
            if (webcamRef.current && socketRef.current?.connected) {
                const imageSrc = webcamRef.current.getScreenshot();
                if (imageSrc) {
                    socketRef.current.emit("send_frame", {
                        session_id: sessionId,
                        frame_base64: imageSrc,
                    });
                }
            }
        }, 2000); // Every 2 seconds for better real-time updates
    }, [sessionId]);

    const stopFrameCapture = useCallback(() => {
        if (frameIntervalRef.current) {
            clearInterval(frameIntervalRef.current);
            frameIntervalRef.current = null;
        }
    }, []);

    // Start/stop frame capture when recording state changes
    useEffect(() => {
        if (isRecording && webcamReady) {
            startFrameCapture();
        } else {
            stopFrameCapture();
        }
        return () => stopFrameCapture();
    }, [isRecording, webcamReady, startFrameCapture, stopFrameCapture]);

    // ─── Timer ───
    useEffect(() => {
        if (isRecording && timeLeft > 0) {
            timerRef.current = setInterval(() => {
                setTimeLeft((prev) => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current);
                        handleStopRecording();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timerRef.current);
    }, [isRecording]);

    // ─── Record Controls ───
    const startVisualizer = (stream) => {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }
        const ctx = audioContextRef.current;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.35;
        source.connect(analyser);
        analyserRef.current = analyser;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        if (!waveformSmoothRef.current || waveformSmoothRef.current.length !== VIS_BAR_COUNT) {
            waveformSmoothRef.current = Array(VIS_BAR_COUNT).fill(0.06);
        }

        // For emitting voice chunks to backend every ~500ms
        let lastEmitTime = Date.now();

        const updateWaveform = () => {
            if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
                audioContextRef.current.resume();
            }

            analyser.getByteFrequencyData(dataArray);

            const sum = dataArray.reduce((a, b) => a + b, 0);
            const energy = sum / dataArray.length;

            const now = Date.now();
            if (now - lastEmitTime > 800) {
                if (socketRef.current?.connected) {
                    socketRef.current.emit("voice_chunk", {
                        session_id: sessionId,
                        energy,
                        timestamp: now,
                    });
                }
                lastEmitTime = now;
            }

            // Few bars, voice-weighted (speech energy is mostly lower bins)
            const smooth = waveformSmoothRef.current;
            const out = [];
            for (let i = 0; i < VIS_BAR_COUNT; i++) {
                const t = i / (VIS_BAR_COUNT - 1);
                const bin = Math.floor((t * t * 0.65 + t * 0.35) * (bufferLength - 1));
                let raw = dataArray[bin] / 255;
                raw = Math.min(1, Math.pow(raw, 0.85) * 1.15);
                const s = smooth[i] * 0.72 + raw * 0.28;
                smooth[i] = s;
                out.push(s);
            }
            setAudioWaveform(out);
            animationFrameRef.current = requestAnimationFrame(updateWaveform);
        };
        updateWaveform();
    };

    const handleStartRecording = async () => {
        console.log("[InterviewRoom] 🎙️ Attempting to start recording...");
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            console.log("[InterviewRoom] ✅ Mic access granted");

            // Find best supported MIME type
            const types = ["audio/webm", "audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];
            const supportedType = types.find(type => MediaRecorder.isTypeSupported(type));
            console.log(`[InterviewRoom] 🎥 Using MIME type: ${supportedType || "default"}`);

            const mediaRecorder = new MediaRecorder(stream, supportedType ? { mimeType: supportedType } : {});
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    console.log(`[InterviewRoom] 📦 Audio chunk received: ${event.data.size} bytes`);
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                console.log(`[InterviewRoom] ⏹️ Recording stopped. Chunks collected: ${audioChunksRef.current.length}`);
                
                // Use the same type we started with
                const audioBlob = new Blob(audioChunksRef.current, { type: supportedType || "audio/webm" });
                console.log(`[InterviewRoom] 📄 Final Blob size: ${audioBlob.size} bytes`);

                stream.getTracks().forEach(track => {
                    track.stop();
                    console.log(`[InterviewRoom] 🔌 Track stopped: ${track.label}`);
                });

                if (audioBlob.size > 1000) {
                    await submitAudio(audioBlob);
                } else {
                    console.warn("[InterviewRoom] ⚠️ Audio blob too small. Did you speak?");
                    setError("Audio recording was too short. Please try again.");
                }
            };

            mediaRecorder.onerror = (e) => {
                console.error("[InterviewRoom] ❌ MediaRecorder Error:", e);
                setError("Recording error occurred. Please refresh.");
            };

            waveformSmoothRef.current = Array(VIS_BAR_COUNT).fill(0.06);
            setAudioWaveform(Array(VIS_BAR_COUNT).fill(0.06));

            mediaRecorder.start(1000); // 1-second timeslices
            setIsRecording(true);
            setAnswering(true);
            setLiveFillers(0);
            setEmotionHistory([]);
            startVisualizer(stream);

            const q = questions[currentIdx];
            setTimeLeft(q?.time_limit || 120);
            console.log("[InterviewRoom] ⏺️ Recording started successfully");
        } catch (err) {
            console.error("[InterviewRoom] ❌ Mic Access Error:", err);
            setError(`Microphone error: ${err.message || "Access denied"}`);
        }
    };

    const submitAudio = async (audioBlob) => {
        setSubmitting(true);
        try {
            const q = questions[currentIdx];
            const result = await submitAnswer(sessionId, q.id, audioBlob);
            setCurrentFeedback(result);
            setAnswerSubmitted(true);
        } catch (err) {
            console.error("Submit Error:", err);
            setError("Failed to analyze your audio answer.");
        }
        setSubmitting(false);
    };

    const handleStopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        }
    }, [isRecording]);

    const handleNextQuestion = () => {
        if (currentIdx + 1 >= questions.length) {
            handleEndSession();
            return;
        }
        setCurrentIdx((prev) => prev + 1);
        setAnswerSubmitted(false);
        setCurrentFeedback(null);
        setIsRecording(false);
        setAnswering(false);
        setLiveFillers(0);
        setEmotionHistory([]);
        const nextQ = questions[currentIdx + 1];
        setTimeLeft(nextQ?.time_limit || 120);
    };

    const handleEndSession = async () => {
        setEnding(true);
        stopFrameCapture();
        try {
            await endSession(sessionId);
            navigate(`/interview/report/${sessionId}`);
        } catch {
            setError("Failed to end session.");
            setEnding(false);
        }
    };

    // ─── Helpers ───
    const formatTime = (secs) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s.toString().padStart(2, "0")}`;
    };

    const emotionConfig = {
        neutral: { icon: <Meh />, color: "#6b7280", label: "Neutral" },
        confident: { icon: <User />, color: "#22c55e", label: "Confident" },
        happy: { icon: <Smile />, color: "#eab308", label: "Happy" },
        nervous: { icon: <AlertCircle />, color: "#ef4444", label: "Nervous" },
        surprised: { icon: <AlertOctagon />, color: "#3b82f6", label: "Surprised" },
    };

    const currentEmotionConfig = emotionConfig[liveEmotion] || emotionConfig.neutral;
    const timerPercent = questions[currentIdx]
        ? (timeLeft / (questions[currentIdx].time_limit || 120)) * 100
        : 100;

    // ─── Loading Screen ───
    if (loading) {
        return (
            <>
                <Navbar />
                <div className="ir-page">
                    {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="ir-loading">
                        <div className="ir-loading-spinner"></div>
                        <h2>Preparing Your Interview...</h2>
                        <p>Generating questions for {role} ({difficulty})</p>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <Navbar />
            <div className="ir-page">
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                <div className="ir-layout">
                    {/* ═══════ LEFT — Webcam & Live Analysis ═══════ */}
                    <div className="ir-left">
                        {/* Webcam Feed */}
                        <div className="ir-webcam-container">
                            <Webcam
                                ref={webcamRef}
                                audio={false}
                                mirrored={true}
                                screenshotFormat="image/jpeg"
                                screenshotQuality={0.8}
                                videoConstraints={{
                                    width: 1280,
                                    height: 720,
                                    facingMode: "user",
                                }}
                                onUserMedia={() => setWebcamReady(true)}
                                onUserMediaError={() => setWebcamReady(false)}
                                className="ir-webcam-video"
                            />

                            {/* Connection indicator */}
                            <div className={`ir-connection-badge ${socketConnected ? "connected" : "disconnected"}`}>
                                <span className="conn-dot"></span>
                                <span className="conn-text">
                                    {socketConnected ? analysisType === "real" ? "AI Live" : "Connected" : "Offline"}
                                </span>
                            </div>

                            {/* Emotion badge overlay */}
                            <AnimatePresence mode="wait">
                                {isRecording && (
                                    <motion.div
                                        className="ir-emotion-badge"
                                        initial={{ opacity: 0, scale: 0.8, y: -10 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.8 }}
                                        key={liveEmotion}
                                        style={{ borderColor: currentEmotionConfig.color }}
                                    >
                                        <span className="emotion-emoji" style={{ color: currentEmotionConfig.color }}>
                                            {currentEmotionConfig.icon}
                                        </span>
                                        <div className="emotion-info">
                                            <span className="emotion-text" style={{ color: currentEmotionConfig.color }}>
                                                {currentEmotionConfig.label}
                                            </span>
                                            <span className="emotion-conf">{liveConfidence}%</span>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Eye contact indicator */}
                            {isRecording && (
                                <div className={`ir-eye-indicator ${lookingAtCamera ? "good" : "warn"}`}>
                                    <span>{lookingAtCamera ? <><Eye size={16} /> Good Eye Contact</> : <><Eye size={16} /> Look at Camera</>}</span>
                                </div>
                            )}

                            {/* Recording indicator */}
                            {isRecording && (
                                <div className="ir-rec-indicator">
                                    <span className="rec-dot"></span>
                                    <span>REC</span>
                                </div>
                            )}
                        </div>

                        {/* ─── Live Analysis Panel ─── */}
                        <div className="ir-live-stats" id="live-stats-card">
                            <div className="stats-header">
                                <h3 className="stats-title">
                                    <Activity size={14} /> Live Analysis
                                </h3>
                                <div className="live-pulse">
                                    <div className="pulse-dot"></div>
                                    <span>LIVE</span>
                                </div>
                            </div>

                            <div className="stats-grid">
                                {/* Compact Progress Bars for Confidence, Eye Contact, Posture */}
                                <div className="stat-item">
                                    <div className="stat-info">
                                        <span className="stat-label">Confidence</span>
                                        <span className="stat-pill-value">{liveConfidence}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${liveConfidence}%` }}
                                            style={{
                                                background: liveConfidence > 70 ? "#22c55e" : liveConfidence > 40 ? "#eab308" : "#ef4444",
                                                height: "100%", borderRadius: "999px"
                                            }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                <div className="stat-item">
                                    <div className="stat-info">
                                        <span className="stat-label">Eye Contact</span>
                                        <span className="stat-pill-value">{liveEyeContact}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${liveEyeContact}%` }}
                                            style={{
                                                background: liveEyeContact > 80 ? "#22c55e" : liveEyeContact > 60 ? "#eab308" : "#ef4444",
                                                height: "100%", borderRadius: "999px"
                                            }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                <div className="stat-item">
                                    <div className="stat-info">
                                        <span className="stat-label">Posture</span>
                                        <span className="stat-pill-value">{livePosture}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${livePosture}%` }}
                                            style={{
                                                background: livePosture > 80 ? "#22c55e" : livePosture > 60 ? "#eab308" : "#ef4444",
                                                height: "100%", borderRadius: "999px"
                                            }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                {/* Compact Row for Voice Stats */}
                                <div className="stat-row-compact">
                                    <div className="stat-pill">
                                        <span className="stat-pill-label">PACE</span>
                                        <span className="stat-pill-value">{liveWpm}</span>
                                    </div>
                                    <div className="stat-pill">
                                        <span className="stat-pill-label">FILLERS</span>
                                        <span className="stat-pill-value">{liveFillers}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ═══════ RIGHT — Question & Controls ═══════ */}
                    <div className="ir-right">
                        {/* Progress bar */}
                        <div className="ir-progress-bar">
                            <div className="progress-info">
                                <span className="progress-text">
                                    Question {currentIdx + 1} of {questions.length}
                                </span>
                                <span className="progress-role">{role} • {difficulty}</span>
                            </div>
                            <div className="progress-track">
                                <motion.div
                                    className="progress-fill"
                                    animate={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                                />
                            </div>
                        </div>

                        {/* Question card */}
                        <AnimatePresence mode="wait">
                            <motion.div
                                className="ir-question-card"
                                key={currentIdx}
                                initial={{ opacity: 0, x: 30 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -30 }}
                                transition={{ duration: 0.3 }}
                            >
                                <div className="question-number">Q{currentIdx + 1}</div>
                                <p className="question-text">{questions[currentIdx]?.text}</p>

                                {/* Timer */}
                                <div className="ir-timer">
                                    <div className={`timer-bar ${timerPercent < 20 ? "timer-danger" : timerPercent < 40 ? "timer-warning" : ""}`}>
                                        <motion.div
                                            className="timer-fill"
                                            animate={{ width: `${timerPercent}%` }}
                                        />
                                    </div>
                                    <span className={`timer-text ${timeLeft <= 10 ? "timer-red" : ""}`}>
                                        <Timer size={16} /> {formatTime(timeLeft)}
                                    </span>
                                </div>
                            </motion.div>
                        </AnimatePresence>

                        {/* Controls */}
                        <div className="ir-controls">
                            {!answering && !answerSubmitted && (
                                <motion.button
                                    className="ir-record-btn"
                                    onClick={handleStartRecording}
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.97 }}
                                    id="start-recording-btn"
                                >
                                    <Mic size={18} fill="#ef4444" color="#ef4444" />
                                    Record Answer
                                </motion.button>
                            )}

                            {isRecording && (
                                <div className="ir-recording-active">
                                    <div
                                        className={`ir-visualizer ${isLightMode ? "ir-visualizer--light" : ""}`}
                                        aria-label="Microphone input level"
                                    >
                                        <div className="ir-visualizer-bars">
                                            {audioWaveform.map((level, i) => (
                                                <div
                                                    key={i}
                                                    className="vis-bar"
                                                    style={{
                                                        transform: `scaleY(${0.1 + Math.min(1, level) * 0.9})`,
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <span className="ir-visualizer-caption">Listening…</span>
                                    </div>
                                    <motion.button
                                        className="ir-stop-btn"
                                        onClick={handleStopRecording}
                                        whileHover={{ scale: 1.03 }}
                                        whileTap={{ scale: 0.97 }}
                                        id="stop-recording-btn"
                                    >
                                        <span className="stop-icon"><Square size={16} fill="white" /></span>
                                        Stop Recording
                                    </motion.button>
                                </div>
                            )}

                            {submitting && (
                                <div className="ir-submitting">
                                    <div className="ir-loading-spinner small"></div>
                                    <span>Analyzing your answer...</span>
                                </div>
                            )}
                        </div>

                        {/* Feedback card */}
                        <AnimatePresence>
                            {answerSubmitted && currentFeedback && (
                                <motion.div
                                    className="ir-feedback-card"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                >
                                    <h4 className="feedback-title"><FileText size={18} /> Answer Analysis</h4>
                                    <div className="feedback-scores">
                                        {[
                                            { label: "Relevance", val: currentFeedback.answer?.relevance_score },
                                            { label: "Depth", val: currentFeedback.answer?.depth_score },
                                            { label: "Communication", val: currentFeedback.answer?.communication_score },
                                            { label: "Overall", val: currentFeedback.answer?.overall_answer_score, overall: true },
                                        ].map((s) => (
                                            <div key={s.label} className={`fb-score ${s.overall ? "overall" : ""}`}>
                                                <span className="fb-label">{s.label}</span>
                                                <motion.span
                                                    className="fb-value"
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
                                                >
                                                    {s.val}
                                                </motion.span>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="feedback-text">{currentFeedback.answer?.ai_feedback}</p>

                                    {/* Facial summary for this answer */}
                                    {currentFeedback.facial && (
                                        <div className="feedback-facial-summary">
                                            <span><Smile size={14} /> {currentFeedback.facial.dominant_emotion}</span>
                                            <span><Target size={14} /> Confidence: {currentFeedback.facial.confidence_score}%</span>
                                            <span><Eye size={14} /> Eye Contact: {currentFeedback.facial.eye_contact_score}%</span>
                                        </div>
                                    )}

                                    <div className="ir-next-actions">
                                        {currentIdx + 1 < questions.length ? (
                                            <button className="ir-next-btn" onClick={handleNextQuestion} id="next-question-btn">
                                                Next Question <ArrowRight size={18} />
                                            </button>
                                        ) : (
                                            <button
                                                className="ir-finish-btn"
                                                onClick={handleEndSession}
                                                disabled={ending}
                                                id="finish-interview-btn"
                                            >
                                                {ending ? "Generating Report..." : <><Check size={20} /> Finish Interview</>}
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* End session early */}
                        {!ending && (
                            <button className="ir-end-early" onClick={handleEndSession} id="end-session-btn">
                                End Interview Early
                            </button>
                        )}
                    </div>
                </div>

                {/* Error overlay */}
                {error && (
                    <div className="ir-error-overlay">
                        <div className="ir-error-card">
                            <AlertTriangle size={32} color="#ef4444" />
                            <p>{error}</p>
                            <button onClick={() => setError("")}>Dismiss</button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

export default InterviewRoom;
