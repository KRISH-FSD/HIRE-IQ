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
    Lightbulb, Volume2, Sparkles
} from "lucide-react";
import { 
    startSession, submitAnswerFastPass, endSession, 
    pollTaskStatus, getTaskResult 
} from "../../services/interviewApi";
import { API_BASE } from "../../services/api";
import Navbar from "../../components/Navbar/Navbar";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import ModernAudioVisualizer from "../../components/ModernAudioVisualizer/ModernAudioVisualizer";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewRoom.css";

const COACHING_INTERVAL_MS = 4000;
const COACHING_RULES = [
    {
        id: "confidence",
        title: "Confidence",
        icon: <User size={14} />,
        metrics: ["liveConfidence"],
        getTip: (val) => {
            if (val < 40) return { text: "Sit up straight and take a deep breath. You've got this!", level: "urgent" };
            if (val < 70) return { text: "Try to speak with more conviction. You're doing well!", level: "info" };
            return { text: "Great confidence! Keep maintaining this strong presence.", level: "good" };
        }
    },
    {
        id: "eye_contact",
        title: "Engagement",
        icon: <Eye size={14} />,
        metrics: ["liveEyeContact"],
        getTip: (val) => {
            if (val < 45) return { text: "Try to look directly at the camera lens more often.", level: "urgent" };
            if (val < 75) return { text: "Good eye contact, but keep it steady.", level: "info" };
            return { text: "Excellent engagement! You look very focused.", level: "good" };
        }
    },
    {
        id: "posture",
        title: "Body Language",
        icon: <Target size={14} />,
        metrics: ["livePosture"],
        getTip: (val) => {
            if (val < 50) return { text: "Posture check: Lean slightly forward to show interest.", level: "urgent" };
            return { text: "Your posture looks professional and engaged.", level: "good" };
        }
    },
    {
        id: "speech",
        title: "Speech Clarity",
        icon: <Mic size={14} />,
        metrics: ["liveFillers", "liveWpm"],
        getTip: (fillers, wpm) => {
            if (fillers > 4) return { text: "Try to minimize filler words. It's okay to pause!", level: "urgent" };
            if (wpm > 160) return { text: "You're speaking a bit fast. Take your time.", level: "info" };
            if (wpm < 80 && wpm > 0) return { text: "Try to pick up the pace a little bit.", level: "info" };
            return { text: "Your speaking pace is clear and professional.", level: "good" };
        }
    }
];

const SOCKET_URL = API_BASE;
const FRAME_CAPTURE_INTERVAL_MS = 1200;
const MAX_EMOTION_HISTORY = 60;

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
        sessionMode,         // 'practice' | 'interview'
    } = location.state || {};

    // Resolved mode — default to 'practice' for safety
    const isPracticeMode  = (sessionMode || "practice") === "practice";
    const isInterviewMode = (sessionMode || "practice") === "interview";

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
    const [pollStage, setPollStage] = useState("Starting AI analysis...");

    // Staged loading messages for better interactivity
    const analysisStages = [
        "Capturing last frames...",
        "Transcribing your audio...",
        "Running Whisper AI model...",
        "Gemini evaluating semantics...",
        "Analyzing body language...",
        "Computing match scores...",
        "Finalizing feedback...",
        "Almost there..."
    ];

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

    // Interview Mode — silent confirmation state
    const [interviewModeConfirm, setInterviewModeConfirm] = useState(false);
    // Collected task IDs in Interview Mode (for end-of-session awareness)
    const interviewTaskIdsRef = useRef([]);

    // Real-time Coaching State
    const [activeTipIdx, setActiveTipIdx] = useState(0);
    const [currentTip, setCurrentTip] = useState(null);

    // Update active tip periodically
    useEffect(() => {
        const interval = setInterval(() => {
            setActiveTipIdx((prev) => (prev + 1) % COACHING_RULES.length);
        }, COACHING_INTERVAL_MS);
        return () => clearInterval(interval);
    }, []);

    // Calculate current tip based on live metrics
    useEffect(() => {
        const rule = COACHING_RULES[activeTipIdx];
        let tip;
        if (rule.id === "speech") {
            tip = rule.getTip(liveFillers, liveWpm);
        } else {
            const metricValue = rule.metrics[0] === "liveConfidence" ? liveConfidence :
                               rule.metrics[0] === "liveEyeContact" ? liveEyeContact :
                               livePosture;
            tip = rule.getTip(metricValue);
        }
        setCurrentTip({ ...tip, title: rule.title, icon: rule.icon });
    }, [activeTipIdx, liveConfidence, liveEyeContact, livePosture, liveFillers, liveWpm]);

    const resolvePendingFeedbackFallback = useCallback((message) => {
        setCurrentFeedback((prev) => {
            if (!prev?.fast_analysis) return prev;
            return {
                ...prev,
                task_id: null,
                fast_analysis: {
                    ...prev.fast_analysis,
                    pending: false,
                    fast_score: prev.fast_analysis.fast_score || 70,
                    fast_feedback:
                        prev.fast_analysis.fast_feedback ||
                        message ||
                        "AI analysis took longer than expected, but your response was recorded successfully. Continue to the next question."
                }
            };
        });
    }, []);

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
            if (sessionId && data.session_id && Number(data.session_id) !== Number(sessionId)) {
                return;
            }

            setLiveEmotion(data.emotion || "neutral");
            setLiveConfidence(Math.round(data.confidence ?? 50));
            setLiveEyeContact(Math.round(data.eye_contact ?? 70));
            setLivePosture(Math.round(data.posture_score ?? 70));
            setLookingAtCamera(data.looking_at_camera ?? true);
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
        };
    }, [sessionId]);

    // ─── Initialize Session ───
    useEffect(() => {
        if (!role || !isAuthenticated) {
            navigate("/interview");
            return;
        }

        const init = async () => {
            if (isInitializedRef.current) return;
            isInitializedRef.current = true;

            try {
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
                    sessionMode || "practice",
                );
                console.log("[InterviewRoom] 🚀 Session Started Successfully:", data.session_id);
                setSessionId(data.session_id);
                
                if (data.questions && data.questions.length > 0) {
                    setQuestions(data.questions);
                    setTimeLeft(data.questions[0].time_limit || 120);
                } else {
                    console.error("[InterviewRoom] ⚠️ No questions received from backend!");
                    setError("The interview started, but no questions were generated. Please try again.");
                }
                setLoading(false);
            } catch (err) {
                console.error("[InterviewRoom] ❌ Failed to start session:", err);
                setError("Failed to connect to the interview server. Please ensure the Flask backend is running on port 5000.");
                setLoading(false);
            }
        };
        init();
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
    ]);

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

    // Keep body-language analysis running for the whole interview room,
    // not only while audio recording is active.
    useEffect(() => {
        if (sessionId && webcamReady && socketConnected) {
            startFrameCapture();
        } else {
            stopFrameCapture();
        }
        return () => stopFrameCapture();
    }, [sessionId, webcamReady, socketConnected, startFrameCapture, stopFrameCapture]);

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
            let step = 0;
            setAnalysisMessage(analysisStages[0]);
            msgInterval = setInterval(() => {
                step = (step + 1) % (analysisStages.length);
                setAnalysisMessage(analysisStages[step]);
            }, 2500);
        }
        return () => {
            if (msgInterval) clearInterval(msgInterval);
        };
    }, [submitting, analysisStages]);

    // ─── Polling for Async Fast Feedback (Scalability Optimization) ───
    useEffect(() => {
        let isMounted = true;
        let pollTimer;

        if (currentFeedback?.fast_analysis?.pending && !currentFeedback?.task_id) {
            setPollStage("Analysis ready");
            resolvePendingFeedbackFallback("AI analysis is ready.");
            return () => {
                isMounted = false;
                clearTimeout(pollTimer);
            };
        }

        if (currentFeedback?.task_id === "sync-fallback" && currentFeedback?.fast_analysis?.pending) {
            setPollStage("Using local AI fallback...");
            resolvePendingFeedbackFallback(
                "Coach insight was generated in local fallback mode. Your answer was captured successfully and you can continue."
            );
            return () => {
                isMounted = false;
                clearTimeout(pollTimer);
            };
        }

        if (currentFeedback?.task_id && currentFeedback?.fast_analysis?.pending) {
            const taskId = currentFeedback.task_id;
            
            const poll = async () => {
                if (!isMounted) return;
                try {
                    const status = await pollTaskStatus(taskId);
                    if (status.stage) {
                        setPollStage(status.stage);
                    }
                    if (status.ready && status.successful) {
                        const result = await getTaskResult(taskId);
                        if (isMounted) {
                            setCurrentFeedback(prev => ({
                                ...prev,
                                fast_analysis: {
                                    ...prev.fast_analysis,
                                    ...result.fast_analysis,
                                    pending: false
                                }
                            }));
                        }
                    } else if (status.ready && !status.successful) {
                        if (isMounted) {
                            setPollStage("Analysis completed with fallback");
                            resolvePendingFeedbackFallback(
                                "The detailed AI coach response could not be completed, but your answer metrics were captured successfully."
                            );
                        }
                    } else {
                        // Poll again in 1 second (faster for snappy UX)
                        pollTimer = setTimeout(poll, 1000);
                    }
                } catch (err) {
                    console.error("[Polling] Async Fast Feedback Error:", err);
                    if (isMounted) {
                        setPollStage("Analysis unavailable");
                        resolvePendingFeedbackFallback(
                            "The AI coach response is temporarily unavailable. Your answer was still saved, and you can continue the interview."
                        );
                    }
                }
            };
            poll();
        }

        return () => {
            isMounted = false;
            clearTimeout(pollTimer);
        };
    }, [currentFeedback?.task_id, currentFeedback?.fast_analysis?.pending, resolvePendingFeedbackFallback]);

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

            setError("");
            setAnalysisType(socketRef.current?.connected ? "live" : "connecting...");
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
        setAnalysisMessage("Running Fast Pass Analysis...");
        try {
            const q = questions[currentIdx];
            const result = await submitAnswerFastPass(sessionId, q.id, audioBlob, "");
            setCurrentFeedback(result);

            if (result.next_question) {
                setQuestions(prev => {
                    const exists = prev.some(existing => existing.id === result.next_question.id);
                    if (exists) return prev;
                    return [...prev, result.next_question];
                });
            }

            if (isInterviewMode) {
                // ── INTERVIEW MODE: collect task_id silently, auto-advance ──
                if (result.task_id && result.task_id !== "sync-fallback") {
                    interviewTaskIdsRef.current.push(result.task_id);
                }
                setSubmitting(false);
                setInterviewModeConfirm(true);
                // Auto-advance after 1.5 s — no feedback shown
                setTimeout(() => {
                    setInterviewModeConfirm(false);
                    setAnswerSubmitted(false);
                    setCurrentFeedback(null);
                    setIsRecording(false);
                    setAnswering(false);
                    setLiveFillers(0);
                    setEmotionHistory([]);
                    if (currentIdx + 1 >= questions.length) {
                        handleEndSession();
                    } else {
                        const nextQ = questions[currentIdx + 1];
                        setTimeLeft(nextQ?.time_limit || 120);
                        setCurrentIdx(prev => prev + 1);
                    }
                }, 1800);
            } else {
                // ── PRACTICE MODE: show full feedback panel ──
                setAnswerSubmitted(true);
                setSubmitting(false);
            }
        } catch (err) {
            console.error("Submit Error:", err);
            setError("Failed to analyze your audio answer.");
            setSubmitting(false);
        }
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
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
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
    
    // Defensive calculation for timer percent to avoid Infinity/NaN
    const currentQuestion = questions[currentIdx];
    const totalTime = (currentQuestion?.time_limit && currentQuestion.time_limit > 0) ? currentQuestion.time_limit : 120;
    const timerPercent = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100));

    const totalQuestionsCount = numQuestions || (questions.length > 0 ? questions.length : 1);
    const progressPercent = Math.max(0, Math.min(100, ((currentIdx + 1) / totalQuestionsCount) * 100));

    // ─── Loading Screen ───
    if (loading) {
        return (
            <div className={`ir-page ${isLightMode ? "light-mode" : ""}`}>
                <Navbar hideTop={true} />
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="ir-loading">
                        <div className="ir-loading-spinner"></div>
                        <h2>Preparing Your Interview...</h2>
                        <p>Generating questions for {role} ({difficulty})</p>
                        {/* Mode badge */}
                        <div className={`ir-mode-badge-loading ${isInterviewMode ? "interview" : "practice"}`}>
                            <span>{isInterviewMode ? "🔴" : "🟢"}</span>
                            {isInterviewMode ? "Interview Mode" : "Practice Mode"}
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

                            {!webcamReady && (
                                <div className="ir-webcam-placeholder">
                                    <div className="placeholder-icon">
                                        <motion.div
                                            animate={{ scale: [1, 1.1, 1] }}
                                            transition={{ repeat: Infinity, duration: 2 }}
                                        >
                                            <Activity size={48} color="rgba(139, 92, 246, 0.4)" />
                                        </motion.div>
                                    </div>
                                    <p>Initializing Webcam...</p>
                                    <span>If this takes too long, check your browser permissions.</span>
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

                        {/* ─── Real-time Coaching Cards ─── */}
                        <AnimatePresence mode="wait">
                            {currentTip && isRecording && (
                                <motion.div 
                                    className={`ir-coaching-card ${currentTip.level}`}
                                    key={activeTipIdx}
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                    transition={{ duration: 0.4 }}
                                >
                                    <div className="coaching-card-header">
                                        <div className="coaching-icon">
                                            {currentTip.icon}
                                        </div>
                                        <span className="coaching-label">Live Coach • {currentTip.title}</span>
                                        <div className="coaching-dot"></div>
                                    </div>
                                    <p className="coaching-text">{currentTip.text}</p>
                                    <div className="coaching-progress-track">
                                        <motion.div 
                                            className="coaching-progress-fill"
                                            initial={{ width: "0%" }}
                                            animate={{ width: "100%" }}
                                            transition={{ duration: COACHING_INTERVAL_MS / 1000, ease: "linear" }}
                                        />
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* ═══════ RIGHT — Question & Controls ═══════ */}
                    <div className="ir-right">
                        {/* Progress bar */}
                        <div className="ir-progress-bar">
                            <div className="progress-info">
                                <div className="progress-left-group">
                                    <span className="progress-text">
                                        Question {currentIdx + 1} of {numQuestions || (questions.length > 0 ? questions.length : 1)}
                                    </span>
                                    <span className="progress-role">{role} • {difficulty}</span>
                                </div>

                                {/* Session mode badge */}
                                <div className={`ir-session-mode-badge ${isInterviewMode ? "interview" : "practice"}`}>
                                    <span>{isInterviewMode ? "🔴" : "🟢"}</span>
                                    {isInterviewMode ? "Interview Mode" : "Practice Mode"}
                                </div>

                                {!ending && (
                                    <button className="ir-header-end-btn" onClick={handleEndSession} title="Stop interview now">
                                        End Session Early
                                    </button>
                                )}
                            </div>
                            <div className="progress-track">
                                <motion.div
                                    className="progress-fill"
                                    animate={{ width: `${progressPercent}%` }}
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
                                <p className="question-text">
                                    {currentQuestion?.text || "Preparing your next technical challenge..."}
                                </p>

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
                                    <div className="btn-icon">
                                        <Mic size={18} />
                                    </div>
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

                            {submitting && (
                                <motion.div 
                                    className="ir-interactive-loader"
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 1.1 }}
                                >
                                    <div className="loader-visual">
                                        <div className="loader-ring"></div>
                                        <div className="loader-ring outer"></div>
                                        <motion.div 
                                            className="loader-core"
                                            animate={{ 
                                                scale: [1, 1.2, 1],
                                                boxShadow: [
                                                    "0 0 20px rgba(124, 58, 237, 0.3)",
                                                    "0 0 40px rgba(124, 58, 237, 0.6)",
                                                    "0 0 20px rgba(124, 58, 237, 0.3)"
                                                ]
                                            }}
                                            transition={{ duration: 2, repeat: Infinity }}
                                        >
                                            <Zap size={24} fill="#8b5cf6" color="#8b5cf6" />
                                        </motion.div>
                                    </div>
                                    <div className="loader-info">
                                        <AnimatePresence mode="wait">
                                            <motion.span 
                                                key={analysisMessage}
                                                className="loader-text"
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -10 }}
                                                transition={{ duration: 0.3 }}
                                            >
                                                {analysisMessage}
                                            </motion.span>
                                        </AnimatePresence>
                                        <div className="loader-progress-track">
                                            <motion.div 
                                                className="loader-progress-bar"
                                                animate={{ width: "100%" }}
                                                transition={{ duration: 15, ease: "linear" }}
                                            />
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </div>

                        <AnimatePresence>
                            {/* ── INTERVIEW MODE: Silent confirmation banner ── */}
                            {isInterviewMode && interviewModeConfirm && (
                                <motion.div
                                    className="ir-interview-confirm"
                                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ duration: 0.3, type: "spring", stiffness: 280, damping: 24 }}
                                >
                                    <div className="irc-icon">
                                        <Check size={28} strokeWidth={3} />
                                    </div>
                                    <div className="irc-text">
                                        <span className="irc-title">Answer Recorded</span>
                                        <span className="irc-sub">Loading next question...</span>
                                    </div>
                                    <div className="irc-dots">
                                        {[0, 1, 2].map(i => (
                                            <motion.div
                                                key={i}
                                                className="irc-dot"
                                                animate={{ opacity: [0.3, 1, 0.3] }}
                                                transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                                            />
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {/* ── PRACTICE MODE: Full feedback panel ── */}
                            {isPracticeMode && answerSubmitted && currentFeedback && (
                                <motion.div
                                    className="ir-feedback-card detailed"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                >
                                    <div className="feedback-header">
                                        <h4 className="feedback-title"><Zap size={20} /> Coach's Insight</h4>
                                        <div className="overall-badge">
                                            <span className="badge-text">QUALITY SCORE</span>
                                            <motion.span
                                                className="badge-score"
                                                initial={{ scale: 0, rotate: -20 }}
                                                animate={{ scale: 1, rotate: 0 }}
                                                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.3 }}
                                            >
                                                {currentFeedback.fast_analysis?.pending ? "..." : (currentFeedback.fast_analysis?.fast_score || 0)}
                                            </motion.span>
                                        </div>
                                    </div>

                                    {currentFeedback.fast_analysis?.pending ? (
                                        <div className="fast-analysis-pending">
                                            <div className="loader-ring small"></div>
                                            <span>{pollStage || "Preparing Coach's Insight..."}</span>
                                        </div>
                                    ) : (
                                        <motion.div
                                            className="student-feedback-box main-hero"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.3 }}
                                        >
                                            <div className="feedback-icon-wrapper">
                                                <Sparkles size={24} className="sparkle-icon" />
                                            </div>
                                            <div className="feedback-content">
                                                <span className="feedback-label">STUDENT COACH INSIGHT</span>
                                                <p className="feedback-text-main">{currentFeedback.fast_analysis.fast_feedback}</p>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* Compact Metrics Row */}
                                    <div className="compact-metrics-grid">
                                        <div className="c-metric">
                                            <span className="c-label">VOICE PACE</span>
                                            <span className="c-value">{(currentFeedback.fast_analysis?.pace_wpm || 0)} WPM</span>
                                        </div>
                                        <div className="c-metric">
                                            <span className="c-label">CONFIDENCE</span>
                                            <span className="c-value">{currentFeedback.fast_analysis?.facial?.confidence_score || 0}%</span>
                                        </div>
                                        <div className="c-metric">
                                            <span className="c-label">EYE CONTACT</span>
                                            <span className="c-value">{currentFeedback.fast_analysis?.facial?.eye_contact_score || 0}%</span>
                                        </div>
                                        <div className="c-metric">
                                            <span className="c-label">FILLERS</span>
                                            <span className={`c-value ${(currentFeedback.fast_analysis?.fillers || 0) > 3 ? "text-warn" : "text-good"}`}>
                                                {currentFeedback.fast_analysis?.fillers || 0}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="ir-next-actions">
                                        {currentIdx + 1 < questions.length ? (
                                            <button
                                                className="ir-next-btn"
                                                onClick={handleNextQuestion}
                                                id="next-question-btn"
                                                disabled={submitting || ending || currentFeedback?.fast_analysis?.pending}
                                            >
                                                Next Question <ArrowRight size={18} />
                                            </button>
                                        ) : (
                                            <button
                                                className="ir-finish-btn"
                                                onClick={handleEndSession}
                                                disabled={ending || submitting || currentFeedback?.fast_analysis?.pending}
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
