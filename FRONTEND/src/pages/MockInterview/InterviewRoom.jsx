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
    Target, Activity, TrendingUp, Zap, MessageSquare,
    Lightbulb, Volume2, Camera
} from "lucide-react";
import { startSession, submitAnswerAsync, endSession } from "../../services/interviewApi";
import { SOCKET_URL, socketAuth } from "../../services/api";
import Navbar from "../../components/Navbar/Navbar";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import ModernAudioVisualizer from "../../components/ModernAudioVisualizer/ModernAudioVisualizer";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewRoom.css";

const FRAME_CAPTURE_INTERVAL_MS = 1200;
const MAX_EMOTION_HISTORY = 60;
const ANALYSIS_STAGES = [
    {
        title: "Saving your answer...",
        detail: "This usually takes around 15 to 20 seconds depending on audio length.",
    },
    {
        title: "Transcribing your audio...",
        detail: "We are turning your speech into text so the AI can understand your answer.",
    },
    {
        title: "Understanding your answer...",
        detail: "The AI is checking relevance, clarity, completeness, and supporting detail.",
    },
    {
        title: "Reviewing voice and body language...",
        detail: "We are combining delivery signals with the content of your answer.",
    },
    {
        title: "Preparing your feedback...",
        detail: "Scores, improvement tips, and your ideal-answer guidance are being generated now.",
    },
    {
        title: "Almost done...",
        detail: "Finalizing the report so everything appears clean and complete.",
    },
];

const InterviewRoom = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();
    const { isLightMode } = useTheme();
    const {
        role,
        difficulty,
        numQuestions,
        feedbackStyle,
        resumeFile,
        jobDescription,
        interviewMode,
        experienceLevel,
        interviewRound,
        companyTarget,
    } = location.state || {};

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
    const isInitializedRef = useRef(false);
    const speechRecognitionRef = useRef(null);
    const browserTranscriptRef = useRef("");
    const isRecordingRef = useRef(false);
    const finishAfterSubmitRef = useRef(false);
    const endingRef = useRef(false);

    const VIS_BAR_COUNT = 12;

    // Session state
    const [sessionId, setSessionId] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [loadingMessage, setLoadingMessage] = useState("Checking camera and microphone...");
    const [preflightStatus, setPreflightStatus] = useState({
        camera: "pending",
        microphone: "pending",
    });

    // Answer state
    const [isRecording, setIsRecording] = useState(false);
    const [answering, setAnswering] = useState(false);
    const [answerSubmitted, setAnswerSubmitted] = useState(false);
    const [currentFeedback, setCurrentFeedback] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [isAiSpeaking, setIsAiSpeaking] = useState(false);

    // Timer
    const [timeLeft, setTimeLeft] = useState(120);

    // Live facial analysis (from Socket.IO)
    const [liveEmotion, setLiveEmotion] = useState("detecting...");
    const [liveConfidence, setLiveConfidence] = useState(0);
    const [liveEyeContact, setLiveEyeContact] = useState(0);
    const [livePosture, setLivePosture] = useState(0);
    const [lookingAtCamera, setLookingAtCamera] = useState(false);
    const [emotionHistory, setEmotionHistory] = useState([]);
    const [analysisType, setAnalysisType] = useState("connecting...");
    const [analysisMessage, setAnalysisMessage] = useState("Analyzing your answer...");
    const [analysisStageIndex, setAnalysisStageIndex] = useState(0);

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

    const cleanupSpeechRecognition = useCallback(() => {
        const recognition = speechRecognitionRef.current;
        if (!recognition) return;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
            recognition.stop();
        } catch {
            // Ignore stop errors when recognition is already inactive.
        }
        speechRecognitionRef.current = null;
    }, []);

    const runDevicePreflight = useCallback(async () => {
        setLoadingMessage("Checking camera and microphone...");
        setPreflightStatus({ camera: "checking", microphone: "checking" });

        const stopTracks = (stream) => stream?.getTracks?.().forEach((track) => track.stop());
        const status = { camera: "blocked", microphone: "blocked" };

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            stopTracks(stream);
            setPreflightStatus({ camera: "ready", microphone: "ready" });
            return { camera: true, microphone: true };
        } catch {
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                stopTracks(videoStream);
                status.camera = "ready";
                setPreflightStatus((prev) => ({ ...prev, camera: "ready", microphone: "checking" }));
            } catch {
                status.camera = "blocked";
                setPreflightStatus((prev) => ({ ...prev, camera: "blocked" }));
            }

            try {
                const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                stopTracks(audioStream);
                status.microphone = "ready";
                setPreflightStatus((prev) => ({ ...prev, microphone: "ready" }));
            } catch {
                status.microphone = "blocked";
                setPreflightStatus((prev) => ({ ...prev, microphone: "blocked" }));
            }
        }

        return {
            camera: status.camera === "ready",
            microphone: status.microphone === "ready",
        };
    }, []);

    const initializeSession = useCallback(async () => {
        if (!role || !isAuthenticated) {
            navigate("/interview");
            return;
        }
        if (isInitializedRef.current) return;
        isInitializedRef.current = true;

        setLoading(true);
        setError("");

        try {
            const permissions = await runDevicePreflight();
            if (!permissions.camera || !permissions.microphone) {
                throw new Error("Camera and microphone access are required to start this interview.");
            }

            setLoadingMessage(
                interviewMode === "resume"
                    ? `Generating resume-based questions (${difficulty})`
                    : `Generating questions for ${role} (${difficulty})`
            );

            const data = await startSession(
                role,
                difficulty,
                numQuestions,
                feedbackStyle,
                resumeFile,
                jobDescription,
                interviewMode,
                experienceLevel,
                interviewRound,
                companyTarget,
            );
            setSessionId(data.session_id);
            setQuestions(data.questions);
            setTimeLeft(data.questions[0]?.time_limit || 120);
            setLoading(false);
        } catch (err) {
            const backendMessage =
                err?.response?.data?.error ||
                err?.response?.data?.message ||
                err?.message;
            setError(backendMessage || "Failed to start session. Make sure the Flask server is running.");
            setLoading(false);
            isInitializedRef.current = false;
        }
    }, [
        role,
        difficulty,
        numQuestions,
        feedbackStyle,
        resumeFile,
        jobDescription,
        interviewMode,
        experienceLevel,
        interviewRound,
        companyTarget,
        isAuthenticated,
        navigate,
        runDevicePreflight,
    ]);

    const startSpeechRecognition = useCallback(() => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;

        browserTranscriptRef.current = "";
        if (!SpeechRecognition) return;

        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
            let finalText = "";
            let interimText = "";

            for (let i = 0; i < event.results.length; i += 1) {
                const result = event.results[i];
                const transcriptChunk = result[0]?.transcript?.trim() || "";
                if (!transcriptChunk) continue;

                if (result.isFinal) {
                    finalText += `${transcriptChunk} `;
                } else {
                    interimText += `${transcriptChunk} `;
                }
            }

            const mergedTranscript = `${finalText}${interimText}`.trim();
            if (mergedTranscript) {
                browserTranscriptRef.current = mergedTranscript;
            }
        };

        recognition.onerror = (event) => {
            console.warn("[InterviewRoom] Browser speech recognition error:", event.error);
        };

        recognition.onend = () => {
            if (isRecordingRef.current && speechRecognitionRef.current === recognition) {
                try {
                    recognition.start();
                } catch {
                    // Ignore restart failures from browser throttling.
                }
            }
        };

        try {
            recognition.start();
            speechRecognitionRef.current = recognition;
        } catch (error) {
            console.warn("[InterviewRoom] Failed to start browser speech recognition:", error);
        }
    }, []);

    // ─── Socket.IO Connection ───
    useEffect(() => {
        const socket = io(SOCKET_URL, {
            auth: socketAuth,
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
            if (sessionId && data.session_id && Number(data.session_id) !== Number(sessionId)) {
                return;
            }

            setLiveEmotion(data.emotion || "neutral");
            setLiveConfidence(Math.round(data.confidence || 50));
            setLiveEyeContact(Math.round(data.eye_contact || 70));
            setLivePosture(Math.round(data.posture_score || 70));
            setLookingAtCamera(data.looking_at_camera !== false);
            setAnalysisType(data.analysis_type || "simulated");

            // Add to emotion history timeline
            setEmotionHistory((prev) => {
                const next = [
                    ...prev,
                    {
                        time: new Date().toISOString(),
                        emotion: data.emotion,
                        confidence: data.confidence,
                        eye_contact: data.eye_contact,
                        posture_score: data.posture_score,
                    },
                ];
                return next.slice(-MAX_EMOTION_HISTORY);
            });
        });

        // Handle live voice feedback
        socket.on("live_feedback", (data) => {
            if (sessionId && data.session_id && Number(data.session_id) !== Number(sessionId)) {
                return;
            }
            setLiveWpm(Math.round(data.pace || 0));
            setLiveFillers((prev) => prev + (data.filler_count || 0));
        });

        return () => {
            socket.disconnect();
            if (audioContextRef.current) audioContextRef.current.close();
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
            cleanupSpeechRecognition();
        };
    }, [sessionId, cleanupSpeechRecognition]);

    // ─── Initialize Session ───
    useEffect(() => {
        initializeSession();
    }, [initializeSession]);

    // ─── Text-to-Speech (AI Voice Simulation) ───
    const speakText = useCallback((text) => {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel(); // Stop current speech
        if (!text) {
            setIsAiSpeaking(false);
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        
        // Try to pick a natural English voice
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => v.lang.includes('en') && (v.name.includes('Google') || v.name.includes('Premium') || v.name.includes('Natural')));
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.onstart = () => setIsAiSpeaking(true);
        utterance.onend = () => setIsAiSpeaking(false);
        utterance.onerror = () => setIsAiSpeaking(false);

        window.speechSynthesis.speak(utterance);
    }, []);

    // Auto-speak the question when it appears
    useEffect(() => {
        if (questions.length > 0 && questions[currentIdx] && !answering && !answerSubmitted) {
            speakText(questions[currentIdx].text);
        }
        return () => {
            if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        };
    }, [currentIdx, questions, answering, answerSubmitted, speakText]);

    // ─── Webcam Frame Capture (every 3 seconds) ───
    const startFrameCapture = useCallback(() => {
        if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);

        const sendFrame = () => {
            if (!sessionId || !webcamRef.current || !socketRef.current?.connected) {
                return;
            }

            const imageSrc = webcamRef.current.getScreenshot();
            if (!imageSrc) {
                return;
            }

            socketRef.current.emit("send_frame", {
                session_id: sessionId,
                frame_base64: imageSrc,
            });
        };

        sendFrame();
        frameIntervalRef.current = setInterval(sendFrame, FRAME_CAPTURE_INTERVAL_MS);
    }, [sessionId]);

    const stopFrameCapture = useCallback(() => {
        if (frameIntervalRef.current) {
            clearInterval(frameIntervalRef.current);
            frameIntervalRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (isRecording && sessionId && webcamReady && socketConnected) {
            startFrameCapture();
        } else {
            stopFrameCapture();
        }
        return () => stopFrameCapture();
    }, [isRecording, sessionId, webcamReady, socketConnected, startFrameCapture, stopFrameCapture]);

    // ─── Timer Logic ───
    useEffect(() => {
        let timer;
        if (isRecording && timeLeft > 0) {
            timer = setInterval(() => {
                setTimeLeft((prev) => {
                    if (prev <= 1) {
                        clearInterval(timer);
                        handleStopRecording();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [isRecording, timeLeft]);

    // Sequence analysis messages while submitting (Interactive Feedback)
    useEffect(() => {
        let msgInterval;
        if (submitting) {
            setAnalysisStageIndex(0);
            msgInterval = setInterval(() => {
                setAnalysisStageIndex((prev) => (prev + 1) % ANALYSIS_STAGES.length);
            }, 2500);
        }
        return () => {
            if (msgInterval) clearInterval(msgInterval);
        };
    }, [submitting]);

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

            animationFrameRef.current = requestAnimationFrame(updateWaveform);
        };
        updateWaveform();
    };

    const handleStartRecording = async () => {
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            setIsAiSpeaking(false);
        }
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
                    await submitAudio(audioBlob, browserTranscriptRef.current.trim());
                } else {
                    console.warn("[InterviewRoom] ⚠️ Audio blob too small. Submitting as short/silent attempt.");
                    await submitAudio(null, browserTranscriptRef.current.trim());
                }
            };

            mediaRecorder.onerror = (e) => {
                console.error("[InterviewRoom] ❌ MediaRecorder Error:", e);
                setError("Recording error occurred. Please refresh.");
            };

            waveformSmoothRef.current = Array(VIS_BAR_COUNT).fill(0.06);
            setAudioWaveform(Array(VIS_BAR_COUNT).fill(0.06));

            setError("");
            setAnalysisType(socketRef.current?.connected ? "live" : "connecting...");
            mediaRecorder.start(1000); // 1-second timeslices
            setIsRecording(true);
            isRecordingRef.current = true;
            setAnswering(true);
            setLiveFillers(0);
            setEmotionHistory([]);
            browserTranscriptRef.current = "";
            startSpeechRecognition();
            startVisualizer(stream);

            const q = questions[currentIdx];
            setTimeLeft(q?.time_limit || 120);
            console.log("[InterviewRoom] ⏺️ Recording started successfully");
        } catch (err) {
            console.error("[InterviewRoom] ❌ Mic Access Error:", err);
            setError(`Microphone error: ${err.message || "Access denied"}`);
        }
    };

    const finalizeSession = useCallback(async () => {
        if (endingRef.current) return;
        endingRef.current = true;
        setEnding(true);
        isRecordingRef.current = false;
        stopFrameCapture();
        cleanupSpeechRecognition();
        try {
            await endSession(sessionId);
            navigate(`/interview/report/${sessionId}`);
        } catch {
            setError("Failed to end session.");
            setEnding(false);
            endingRef.current = false;
        }
    }, [cleanupSpeechRecognition, navigate, sessionId, stopFrameCapture]);

    const submitAudio = async (audioBlob, browserTranscript = "") => {
        let submitSucceeded = false;
        setSubmitting(true);
        try {
            const q = questions[currentIdx];
            const result = await submitAnswerAsync(
                sessionId,
                q.id,
                audioBlob,
                browserTranscript,
                (stage, progress) => {
                    if (stage) {
                        setAnalysisMessage(stage);
                    }
                    if (typeof progress === "number" && progress >= 85) {
                        setAnalysisType("finalizing");
                    }
                }
            );
            setCurrentFeedback(result);
            
            // If the backend generated a dynamic next question, add it to our list
            if (result.next_question) {
                setQuestions(prev => {
                    const exists = prev.some(existing => existing.id === result.next_question.id);
                    if (exists) return prev;
                    return [...prev, result.next_question];
                });
            }
            
            setAnswerSubmitted(true);
            
            // Speak the AI feedback automatically
            if (result.answer?.ai_feedback) {
                speakText(result.answer.ai_feedback);
            }
            submitSucceeded = true;
        } catch (err) {
            console.error("Submit Error:", err);
            const backendMessage =
                err?.response?.data?.error ||
                err?.response?.data?.message ||
                err?.message;
            setError(backendMessage || "Failed to analyze your audio answer.");
        } finally {
            setSubmitting(false);
            if (finishAfterSubmitRef.current) {
                finishAfterSubmitRef.current = false;
                if (submitSucceeded) {
                    await finalizeSession();
                } else {
                    setEnding(false);
                }
            }
        }
    };

    const handleStopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            cleanupSpeechRecognition();
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            isRecordingRef.current = false;
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        }
    }, [cleanupSpeechRecognition, isRecording]);

    const handleNextQuestion = () => {
        if (currentIdx + 1 >= questions.length) {
            handleEndSession();
            return;
        }
        setCurrentIdx((prev) => prev + 1);
        setAnswerSubmitted(false);
        setCurrentFeedback(null);
        setIsRecording(false);
        isRecordingRef.current = false;
        setAnswering(false);
        setLiveFillers(0);
        setEmotionHistory([]);
        const nextQ = questions[currentIdx + 1];
        setTimeLeft(nextQ?.time_limit || 120);
    };

    const handleEndSession = async () => {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        if (endingRef.current) return;

        if (isRecording && mediaRecorderRef.current) {
            finishAfterSubmitRef.current = true;
            setEnding(true);
            handleStopRecording();
            return;
        }

        if (submitting) {
            finishAfterSubmitRef.current = true;
            setEnding(true);
            return;
        }

        await finalizeSession();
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
    const interviewSubLabel =
        interviewMode === "resume"
            ? `Resume Context • ${difficulty}`
            : `${role} • ${difficulty}`;
    const currentAnalysisStage = ANALYSIS_STAGES[analysisStageIndex] || ANALYSIS_STAGES[0];

    // ─── Loading Screen ───
    if (loading) {
        return (
            <div className={`ir-page ${isLightMode ? "light-mode" : ""}`}>
                <Navbar hideTop={true} />
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="ir-loading">
                        <div className="ir-loading-spinner"></div>
                        <h2>Preparing Your Interview...</h2>
                        <p>{loadingMessage}</p>
                        <div className="ir-preflight-status">
                            <div className={`ir-preflight-pill ${preflightStatus.camera}`}>
                                <Camera size={15} />
                                <span>Camera</span>
                                <strong>{preflightStatus.camera === "ready" ? "Ready" : preflightStatus.camera === "blocked" ? "Blocked" : "Checking"}</strong>
                            </div>
                            <div className={`ir-preflight-pill ${preflightStatus.microphone}`}>
                                <Mic size={15} />
                                <span>Microphone</span>
                                <strong>{preflightStatus.microphone === "ready" ? "Ready" : preflightStatus.microphone === "blocked" ? "Blocked" : "Checking"}</strong>
                            </div>
                        </div>
                    </div>
                </div>
        );
    }

    if (!sessionId && error) {
        return (
            <div className={`ir-page ${isLightMode ? "light-mode" : ""}`}>
                <Navbar hideTop={true} />
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="ir-loading">
                    <div className="ir-preflight-card">
                        <AlertTriangle size={28} color="#ef4444" />
                        <h2>We need camera and microphone access</h2>
                        <p>
                            {preflightStatus.camera !== "ready" || preflightStatus.microphone !== "ready"
                                ? error
                                : (error || "We could not start the interview session.")}
                        </p>
                        <div className="ir-preflight-status compact">
                            <div className={`ir-preflight-pill ${preflightStatus.camera}`}>
                                <Camera size={15} />
                                <span>Camera</span>
                                <strong>{preflightStatus.camera === "ready" ? "Ready" : "Blocked"}</strong>
                            </div>
                            <div className={`ir-preflight-pill ${preflightStatus.microphone}`}>
                                <Mic size={15} />
                                <span>Microphone</span>
                                <strong>{preflightStatus.microphone === "ready" ? "Ready" : "Blocked"}</strong>
                            </div>
                        </div>
                        <div className="ir-preflight-actions">
                            <button className="ir-preflight-btn secondary" onClick={() => navigate("/interview")}>
                                Back to Setup
                            </button>
                            <button className="ir-preflight-btn" onClick={initializeSession}>
                                Try Again
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`ir-page ${isLightMode ? "light-mode" : ""}`}>
            <Navbar hideTop={true} />
            {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="ir-layout">
                    {/* ═══════ LEFT — Webcam & Live Analysis ═══════ */}
                    <div className="ir-left">
                        {/* Webcam Feed */}
                        <div className="ir-webcam-container">
                            {isRecording ? (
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
                            ) : (
                                <div className="ir-webcam-video" style={{ display: "grid", placeItems: "center", color: "#64748b" }}>
                                    Camera starts when recording begins
                                </div>
                            )}

                            {/* Connection indicator */}
                            <div className={`ir-connection-badge ${socketConnected ? "connected" : "disconnected"}`}>
                                <span className="conn-dot"></span>
                                <span className="conn-text">
                                    {socketConnected ? analysisType === "real" ? "AI Connected" : "Connected" : "Offline"}
                                </span>
                            </div>

                            {/* AI Voice Activity Indicator */}
                            <AnimatePresence>
                                {isAiSpeaking && (
                                    <motion.div 
                                        className="ir-ai-speaking-badge"
                                        initial={{ opacity: 0, scale: 0.8 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.8 }}
                                        style={{ position: 'absolute', top: '15px', right: '15px', display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(139, 92, 246, 0.9)', padding: '6px 12px', borderRadius: '20px', color: 'white', fontSize: '0.8rem', fontWeight: 600, zIndex: 10, backdropFilter: 'blur(4px)' }}
                                    >
                                        <Volume2 size={14} />
                                        <span>AI Speaking...</span>
                                        <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                                            {[1, 2, 3].map(i => (
                                                <motion.div 
                                                    key={i}
                                                    animate={{ height: ['4px', '12px', '4px'] }}
                                                    transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
                                                    style={{ width: '3px', background: 'white', borderRadius: '2px' }}
                                                />
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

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
                                <div className="stats-category-label">Body Language</div>
                                
                                <div className="stat-item modern-stat">
                                    <div className="stat-info">
                                        <span className="stat-label"><User size={12}/> Confidence</span>
                                        <span className="stat-value-highlight">{liveConfidence}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${liveConfidence}%` }}
                                            style={{ background: "linear-gradient(90deg, #3b82f6, #8b5cf6)" }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                <div className="stat-item modern-stat">
                                    <div className="stat-info">
                                        <span className="stat-label"><Eye size={12}/> Eye Contact</span>
                                        <span className="stat-value-highlight">{liveEyeContact}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${liveEyeContact}%` }}
                                            style={{ background: "linear-gradient(90deg, #10b981, #059669)" }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                <div className="stat-item modern-stat">
                                    <div className="stat-info">
                                        <span className="stat-label"><Target size={12}/> Posture</span>
                                        <span className="stat-value-highlight">{livePosture}%</span>
                                    </div>
                                    <div className="stat-bar-container">
                                        <motion.div
                                            className="stat-bar"
                                            animate={{ width: `${livePosture}%` }}
                                            style={{ background: "linear-gradient(90deg, #f59e0b, #d97706)" }}
                                            transition={{ duration: 0.5 }}
                                        />
                                    </div>
                                </div>

                                <div className="stats-category-label mt-2">Voice & Speech</div>
                                
                                <div className="stat-row-compact">
                                    <div className="modern-stat-pill">
                                        <Activity size={16} className="icon-blue" />
                                        <div className="pill-content">
                                            <span className="pill-label">Pace (WPM)</span>
                                            <span className="pill-value">{liveWpm}</span>
                                        </div>
                                    </div>
                                    <div className="modern-stat-pill">
                                        <AlertCircle size={16} className="icon-pink" />
                                        <div className="pill-content">
                                            <span className="pill-label">Fillers</span>
                                            <span className="pill-value">{liveFillers}</span>
                                        </div>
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
                            <div className="progress-info">
                                <div className="progress-left-group">
                                    <span className="progress-text">
                                        Question {currentIdx + 1} of {numQuestions || questions.length}
                                    </span>
                                    <span className="progress-role">{interviewSubLabel}</span>
                                </div>
                                
                                {!ending && (
                                    <button className="ir-header-end-btn" onClick={handleEndSession} title="Stop interview now">
                                        End Session Early
                                    </button>
                                )}
                            </div>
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
                                    <ModernAudioVisualizer 
                                        analyser={analyserRef.current} 
                                        isLightMode={isLightMode} 
                                    />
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

                        </div>

                        <AnimatePresence>
                            {answerSubmitted && currentFeedback && (
                                <motion.div
                                    className="ir-feedback-card detailed"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                >
                                    <div className="feedback-header">
                                        <h4 className="feedback-title"><BarChart3 size={20} /> Analysis Summary</h4>
                                        <div className="overall-badge">
                                            <span className="badge-text">MATCH SCORE</span>
                                            <motion.span 
                                                className="badge-score" 
                                                initial={{ scale: 0, rotate: -20 }} 
                                                animate={{ scale: 1, rotate: 0 }} 
                                                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.3 }}
                                            >
                                                {currentFeedback.answer?.overall_answer_score}
                                            </motion.span>
                                        </div>
                                    </div>

                                    <div className="analysis-section-title">
                                        <MessageSquare size={16} /> Evaluation Source
                                    </div>
                                    <div className="ai-feedback-box">
                                        <p className="ai-feedback-text">
                                            {currentFeedback.answer?.evaluation_label || "Fallback scoring"}
                                        </p>
                                        {currentFeedback.answer?.evaluation_reason && (
                                            <p className="ai-feedback-text">
                                                {currentFeedback.answer.evaluation_reason}
                                            </p>
                                        )}
                                        {currentFeedback.answer?.evaluated_question_text && (
                                            <p className="ai-feedback-text">
                                                Evaluated against: {currentFeedback.answer.evaluated_question_text}
                                            </p>
                                        )}
                                    </div>

                                    {/* AI Answer Quality */}
                                    <div className="analysis-section-title"><MessageSquare size={16} /> Content Quality</div>
                                    <div className="modern-scores-grid">
                                        {[
                                            { label: "Relevance", val: currentFeedback.answer?.relevance_score, color: "#8b5cf6" },
                                            { label: "Depth", val: currentFeedback.answer?.depth_score, color: "#0ea5e9" },
                                            { label: "Communication", val: currentFeedback.answer?.communication_score, color: "#ec4899" },
                                        ].map((s) => (
                                            <div key={s.label} className="modern-score-card">
                                                <div className="score-ring" style={{ background: `conic-gradient(${s.color} ${(s.val || 0)*3.6}deg, rgba(255,255,255,0.1) 0deg)` }}>
                                                    <span className="score-ring-val">{s.val}</span>
                                                </div>
                                                <span className="modern-score-label">{s.label}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* AI Insights & Feedback */}
                                    <div className="ai-feedback-box">
                                        <p className="ai-feedback-text">{currentFeedback.answer?.ai_feedback}</p>
                                        
                                        {currentFeedback.answer?.ideal_answer_hint && (
                                            <div className="ai-hint-box">
                                                <Lightbulb size={16} className="hint-icon" />
                                                <div className="hint-content">
                                                    <strong>Ideal Approach:</strong> {currentFeedback.answer.ideal_answer_hint}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Actionable Tips */}
                                    {currentFeedback.answer?.improvement_tips?.length > 0 && (
                                        <div className="improvement-tips-container">
                                            <div className="analysis-section-title"><TrendingUp size={16} /> Actionable Tips</div>
                                            <ul className="improvement-tips-list">
                                                {currentFeedback.answer.improvement_tips.map((tip, idx) => (
                                                    <motion.li key={idx} initial={{opacity:0, x:-10}} animate={{opacity:1, x:0}} transition={{delay: idx*0.1}}>
                                                        <Zap size={14} className="tip-icon" /> {tip}
                                                    </motion.li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Deep Metrics Multi-column */}
                                    <div className="deep-metrics-container">
                                        {/* Voice Column */}
                                        <div className="metrics-col">
                                            <div className="analysis-section-title"><Volume2 size={16} /> Voice Analysis</div>
                                            {currentFeedback.voice ? (
                                                <div className="metrics-list">
                                                    <div className="metric-row">
                                                        <span className="metric-name">Pace (WPM)</span>
                                                        <span className="metric-val text-blue">{currentFeedback.voice.pace_wpm}</span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Avg Pitch</span>
                                                        <span className="metric-val">{currentFeedback.voice.pitch_avg?.toFixed(1) || 0} Hz</span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Fillers</span>
                                                        <span className={`metric-val ${currentFeedback.voice.filler_word_count > 3 ? "text-warn" : "text-good"}`}>
                                                            {currentFeedback.voice.filler_word_count}
                                                        </span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Clarity Score</span>
                                                        <span className="metric-val">{currentFeedback.voice.clarity_score}/100</span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="no-data">No voice data captured</div>
                                            )}
                                        </div>

                                        {/* Body Language Column */}
                                        <div className="metrics-col">
                                            <div className="analysis-section-title"><Target size={16} /> Body Language</div>
                                            {currentFeedback.facial ? (
                                                <div className="metrics-list">
                                                    <div className="metric-row">
                                                        <span className="metric-name">Emotion</span>
                                                        <span className="metric-val capitalize">{currentFeedback.facial.dominant_emotion}</span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Confidence</span>
                                                        <span className="metric-val text-green">{currentFeedback.facial.confidence_score}%</span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Eye Contact</span>
                                                        <span className="metric-val">{currentFeedback.facial.eye_contact_score}%</span>
                                                    </div>
                                                    <div className="metric-row">
                                                        <span className="metric-name">Posture</span>
                                                        <span className="metric-val">{currentFeedback.facial.posture_score}%</span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="no-data">No camera data captured</div>
                                            )}
                                        </div>
                                    </div>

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
                    </div>
                </div>

                <AnimatePresence>
                    {submitting && (
                        <motion.div
                            className="ir-analysis-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            <motion.div
                                className="ir-analysis-modal"
                                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                                transition={{ duration: 0.25 }}
                            >
                                <div className="ir-analysis-orbit">
                                    <div className="loader-ring"></div>
                                    <div className="loader-ring outer"></div>
                                    <motion.div
                                        className="loader-core"
                                        animate={{
                                            scale: [1, 1.12, 1],
                                            boxShadow: [
                                                "0 0 20px rgba(124, 58, 237, 0.26)",
                                                "0 0 40px rgba(124, 58, 237, 0.45)",
                                                "0 0 20px rgba(124, 58, 237, 0.26)",
                                            ],
                                        }}
                                        transition={{ duration: 2, repeat: Infinity }}
                                    >
                                        <Zap size={26} fill="#8b5cf6" color="#8b5cf6" />
                                    </motion.div>
                                </div>

                                <div className="ir-analysis-copy">
                                    <span className="ir-analysis-badge">AI analysis in progress</span>
                                    <h3 className="ir-analysis-heading">Please wait while we process your answer</h3>
                                    <AnimatePresence mode="wait">
                                        <motion.p
                                            key={currentAnalysisStage.title}
                                            className="ir-analysis-title"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.25 }}
                                        >
                                            {currentAnalysisStage.title}
                                        </motion.p>
                                    </AnimatePresence>
                                    <p className="ir-analysis-detail">{currentAnalysisStage.detail}</p>
                                    <p className="ir-analysis-status">Current step: {analysisMessage}</p>
                                    <div className="ir-analysis-meta">
                                        <span>Expected wait: 15-20 seconds</span>
                                        <span>Please keep this tab open</span>
                                    </div>
                                    <div className="loader-progress-track ir-analysis-progress-track">
                                        <motion.div
                                            className="loader-progress-bar"
                                            animate={{ width: "100%" }}
                                            transition={{ duration: 18, ease: "linear" }}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>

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
    );
};

export default InterviewRoom;
