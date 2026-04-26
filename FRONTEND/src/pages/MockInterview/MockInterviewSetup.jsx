import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
    Target,
    FileText,
    Users,
    Briefcase,
    Code,
    Monitor,
    HardDrive,
    Layers,
    Smartphone,
    GitBranch,
    BarChart2,
    Brain,
    TrendingUp,
    FlaskConical,
    Database,
    Cloud,
    Shield,
    Network,
    Cpu,
    ClipboardList,
    Eye,
    BookOpen,
    Bug,
    Settings,
    Sparkles,
    ListOrdered,
    MessageSquare,
    Building2,
    Rocket,
    Newspaper,
    Lock,
    FileUp,
    CheckCircle,
    Camera,
    Mic,
    Search,
    ArrowRight,
    Circle,
    Zap,
    Sprout,
    Star
} from "lucide-react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./MockInterviewSetup.css";

// ── DATA ─────────────────────────────────────────────────────────
const INTERVIEW_MODES = [
    { id: "domain", icon: <Target size={22} />, title: "Domain Interview", subtitle: "Role-specific technical questions", badge: "Most Popular", color: "#7c3aed", colorRgb: "124 58 237", requiresResume: false },
    { id: "resume", icon: <FileText size={22} />, title: "Resume-Based", subtitle: "Hyper-personalized from your experience", badge: "Smart AI", color: "#2563eb", colorRgb: "37 99 235", requiresResume: true },
    { id: "hr", icon: <Users size={22} />, title: "HR Interview", subtitle: "Culture fit & behavioral questions", badge: "Soft Skills", color: "#059669", colorRgb: "5 150 105", requiresResume: false },
];

const ROLE_CATEGORIES = [
    {
        label: "📱 Engineering", roles: [
            { value: "Software Engineer", icon: <Code size={14} />, desc: "DSA · System Design" },
            { value: "Frontend Developer", icon: <Monitor size={14} />, desc: "React · UI/UX · Web" },
            { value: "Backend Developer", icon: <HardDrive size={14} />, desc: "APIs · Databases · Node" },
            { value: "Full Stack Developer", icon: <Layers size={14} />, desc: "End-to-End mastery" },
            { value: "Mobile Developer", icon: <Smartphone size={14} />, desc: "iOS · Android · RN" },
            { value: "DevOps Engineer", icon: <GitBranch size={14} />, desc: "CI/CD · Kubernetes" },
        ]
    },
    {
        label: "📊 Data & AI", roles: [
            { value: "Data Scientist", icon: <BarChart2 size={14} />, desc: "ML · Statistics · Python" },
            { value: "Machine Learning Engineer", icon: <Brain size={14} />, desc: "Deep Learning · MLOps" },
            { value: "Data Analyst", icon: <TrendingUp size={14} />, desc: "SQL · Power BI · Excel" },
            { value: "AI Research Scientist", icon: <FlaskConical size={14} />, desc: "LLMs · Research" },
            { value: "Data Engineer", icon: <Database size={14} />, desc: "Pipelines · Spark · ETL" },
        ]
    },
    {
        label: "🔒 Infra & Security", roles: [
            { value: "Cloud Architect", icon: <Cloud size={14} />, desc: "AWS · Azure · GCP" },
            { value: "Cybersecurity Analyst", icon: <Shield size={14} />, desc: "Security · Audits" },
            { value: "Site Reliability Engineer", icon: <Network size={14} />, desc: "SRE · Observability" },
            { value: "Embedded Systems Engineer", icon: <Cpu size={14} />, desc: "C/C++ · RTOS · IoT" },
        ]
    },
    {
        label: "📋 Product & Design", roles: [
            { value: "Product Manager", icon: <ClipboardList size={14} />, desc: "Strategy · Roadmaps" },
            { value: "UI/UX Designer", icon: <Eye size={14} />, desc: "Figma · User Research" },
            { value: "Business Analyst", icon: <BookOpen size={14} />, desc: "Requirements · BRD" },
        ]
    },
    {
        label: "🧪 Quality", roles: [
            { value: "QA Engineer", icon: <Bug size={14} />, desc: "Testing · Selenium" },
            { value: "SDET", icon: <Settings size={14} />, desc: "Automation · CI Pipelines" },
        ]
    },
    {
        label: "💼 Leadership", roles: [
            { value: "Engineering Manager", icon: <Users size={14} />, desc: "People · Delivery" },
            { value: "Technical Lead", icon: <Sparkles size={14} />, desc: "Architecture · Mentoring" },
        ]
    },
];

const EXPERIENCE_LEVELS = [
    { value: "fresher", label: "Fresher", icon: <Sprout size={24} />, years: "0–1 yr" },
    { value: "mid", label: "Mid-level", icon: <Rocket size={24} />, years: "2–4 yr" },
    { value: "senior", label: "Senior", icon: <Star size={24} />, years: "5+ yr" },
];

const INTERVIEW_ROUNDS = [
    { value: "screening", label: "Screening Call", num: "1", desc: "Recruiter screen" },
    { value: "technical", label: "Technical Round", num: "2", desc: "Coding & design" },
    { value: "system_design", label: "System Design", num: "3", desc: "Architecture" },
    { value: "final", label: "Final / Culture", num: "4", desc: "Leadership & fit" },
];

const COMPANY_TARGETS = [
    { value: "FAANG", label: "FAANG / MAANG" },
    { value: "Startup", label: "Startup" },
    { value: "Product MNC", label: "Product MNC" },
    { value: "Service Based", label: "Service Based" },
    { value: "Government / PSU", label: "Govt / PSU" },
];

const DIFFICULTIES = [
    { value: "Easy", color: "#22c55e", rgb: "34 197 94", desc: "Warm-up" },
    { value: "Medium", color: "#eab308", rgb: "234 179 8", desc: "Interview standard" },
    { value: "Hard", color: "#ef4444", rgb: "239 68 68", desc: "FAANG difficulty" },
];

const FEEDBACK_STYLES = [
    { value: "FAANG", icon: <Building2 size={22} />, desc: "Rigorous & technical" },
    { value: "Startup", icon: <Rocket size={22} />, desc: "Casual & culture-fit" },
    { value: "Corporate", icon: <Newspaper size={22} />, desc: "Formal & structured" },
];

const QUESTION_COUNTS = [
    { n: 3, label: "Quick", time: "~7 min" },
    { n: 5, label: "Standard", time: "~12 min" },
    { n: 10, label: "Deep Dive", time: "~25 min" },
];

// ── SESSION MODE DATA ─────────────────────────────────────────────
const SESSION_MODES = [
    {
        id: "practice",
        emoji: "🟢",
        title: "Practice Mode",
        tagline: "Learn & Improve",
        points: ["Feedback after every question", "See transcript + score instantly", "AI coaching tips in real time"],
        color: "#22c55e",
        colorRgb: "34 197 94",
        borderGlow: "rgba(34,197,94,0.35)",
        best: "Beginners & daily practice",
    },
    {
        id: "interview",
        emoji: "🔴",
        title: "Interview Mode",
        tagline: "Simulate Real Interview",
        points: ["No feedback mid-session", "Realistic interview pressure", "Full report at the end"],
        color: "#ef4444",
        colorRgb: "239 68 68",
        borderGlow: "rgba(239,68,68,0.35)",
        best: "Final prep & confidence building",
    },
];

// ── Animation helper
const fadeUp = (delay = 0) => ({
    initial: { opacity: 0, y: 15 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-20px" },
    transition: { duration: 0.35, delay, ease: "easeOut" },
});

// ════════════════════════════════════════════════════════════════
//  COMPONENT
// ════════════════════════════════════════════════════════════════
const MockInterviewSetup = () => {
    const navigate = useNavigate();
    const { isLightMode } = useTheme();
    const { isAuthenticated } = useAuth();
    const previewVideoRef = useRef(null);
    const previewStreamRef = useRef(null);
    const previewAudioContextRef = useRef(null);
    const previewAnalyserRef = useRef(null);
    const previewAnimationRef = useRef(null);

    const [role, setRole] = useState("Software Engineer");
    const [difficulty, setDifficulty] = useState("Medium");
    const [numQuestions, setNumQuestions] = useState(5);
    const [feedbackStyle, setFeedbackStyle] = useState("FAANG");
    const [interviewMode, setInterviewMode] = useState("domain");
    const [experienceLevel, setExperienceLevel] = useState("mid");
    const [interviewRound, setInterviewRound] = useState("technical");
    const [companyTarget, setCompanyTarget] = useState("FAANG");
    const [resumeFile, setResumeFile] = useState(null);
    const [jobDescription, setJobDescription] = useState("");
    const [roleSearch, setRoleSearch] = useState("");
    const [cameraReady, setCameraReady] = useState(false);
    const [micReady, setMicReady] = useState(false);
    const [checking, setChecking] = useState(false);
    const [toast, setToast] = useState(null);
    const [showDevicePopup, setShowDevicePopup] = useState(false);
    const [deviceError, setDeviceError] = useState("");
    const [micLevel, setMicLevel] = useState(0);
    // Dual-mode system
    const [sessionMode, setSessionMode] = useState("practice");
    const toastTimerRef = useRef(null);

    const showToast = useCallback((message, type = "error") => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToast({ message, type });
        toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    }, []);

    const stopPreviewSession = useCallback(() => {
        if (previewAnimationRef.current) {
            cancelAnimationFrame(previewAnimationRef.current);
            previewAnimationRef.current = null;
        }
        if (previewAudioContextRef.current) {
            previewAudioContextRef.current.close().catch(() => {});
            previewAudioContextRef.current = null;
        }
        if (previewStreamRef.current) {
            previewStreamRef.current.getTracks().forEach((track) => track.stop());
            previewStreamRef.current = null;
        }
        previewAnalyserRef.current = null;
        setMicLevel(0);
        if (previewVideoRef.current) {
            previewVideoRef.current.srcObject = null;
        }
    }, []);

    const startMicMeter = useCallback((stream) => {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) return;

        const audioContext = new AudioContextCtor();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        previewAudioContextRef.current = audioContext;
        previewAnalyserRef.current = analyser;

        const tick = () => {
            if (!previewAnalyserRef.current) return;
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((sum, value) => sum + value, 0) / data.length;
            setMicLevel(Math.min(100, Math.round((avg / 255) * 100)));
            previewAnimationRef.current = requestAnimationFrame(tick);
        };

        tick();
    }, []);

    const runDeviceCheck = useCallback(async ({ silent = false } = {}) => {
        setChecking(true);
        setDeviceError("");
        try {
            stopPreviewSession();
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            previewStreamRef.current = stream;
            setCameraReady(true);
            setMicReady(true);

            if (previewVideoRef.current) {
                previewVideoRef.current.srcObject = stream;
                previewVideoRef.current.play().catch(() => {});
            }

            if (showDevicePopup) {
                startMicMeter(stream);
            } else {
                stream.getTracks().forEach((track) => track.stop());
                previewStreamRef.current = null;
            }
        } catch (error) {
            stopPreviewSession();
            setCameraReady(false);
            setMicReady(false);
            const fallbackMessage = "Unable to access camera or microphone. Please allow permissions and try again.";
            const message = error?.name === "NotAllowedError"
                ? "Camera and microphone permission was blocked. Please allow access and try again."
                : fallbackMessage;
            setDeviceError(message);
            if (!silent) showToast(message, "error");
        }
        setChecking(false);
    }, [showDevicePopup, showToast, startMicMeter, stopPreviewSession]);

    const handleStart = () => {
        if (!isAuthenticated) { showToast("Please log in to start a mock interview.", "error"); return; }
        if (interviewMode === "resume" && !resumeFile) { showToast("Please upload your resume for Resume-Based mode.", "error"); return; }
        setShowDevicePopup(true);
    };

    const handleEnterInterviewRoom = () => {
        if (!cameraReady || !micReady) {
            showToast("Please complete the camera and microphone check before entering.", "error");
            return;
        }
        stopPreviewSession();
        setShowDevicePopup(false);
        navigate("/interview/room", { state: { role, difficulty, numQuestions, feedbackStyle, resumeFile, jobDescription, interviewMode, experienceLevel, interviewRound, companyTarget, sessionMode } });
    };

    const handleCloseDevicePopup = useCallback(() => {
        stopPreviewSession();
        setShowDevicePopup(false);
        setDeviceError("");
    }, [stopPreviewSession]);

    useEffect(() => {
        if (showDevicePopup) {
            runDeviceCheck({ silent: true });
        } else {
            stopPreviewSession();
        }
    }, [showDevicePopup, runDeviceCheck, stopPreviewSession]);

    useEffect(() => () => stopPreviewSession(), [stopPreviewSession]);

    const filteredCategories = useMemo(() => {
        if (!roleSearch.trim()) return ROLE_CATEGORIES;
        return ROLE_CATEGORIES.map(c => ({
            ...c,
            roles: c.roles.filter(r => r.value.toLowerCase().includes(roleSearch.toLowerCase()))
        })).filter(c => c.roles.length > 0);
    }, [roleSearch]);

    const activeMode = INTERVIEW_MODES.find(m => m.id === interviewMode);
    const isResumeMode = interviewMode === "resume";
    const activeSessionMode = SESSION_MODES.find(m => m.id === sessionMode);

    return (
        <>
            <Navbar hideDock={true} />
            <div className="mi-setup-page">
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                {/* Toast */}
                <AnimatePresence>
                    {toast && (
                        <motion.div
                            className={`mi-toast mi-toast-${toast.type}`}
                            initial={{ opacity: 0, y: -46, scale: 0.94 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -46, scale: 0.94 }}
                            transition={{ type: "spring", stiffness: 320, damping: 26 }}
                        >
                            <span className="mi-toast-msg">{toast.message}</span>
                            <button className="mi-toast-close" onClick={() => setToast(null)}>✕</button>
                        </motion.div>
                    )}
                </AnimatePresence>

                <section className="mi-setup-section" id="setup">

                    {/* ── HEADER ── */}
                    <motion.div className="mi-section-header" {...fadeUp(0)}>
                        <h2 className="mi-section-title">Configure Your <span className="gradient-text">Session</span></h2>
                        <p className="mi-section-desc">Pick your interview mode and customize every detail</p>
                    </motion.div>

                    {/* ══════════════════════════════════════════════
                        SESSION MODE TOGGLE (Practice vs Interview)
                        The most important choice — shown FIRST
                    ══════════════════════════════════════════════ */}
                    <motion.div className="mi-session-mode-section" {...fadeUp(0.03)}>
                        <div className="mi-session-mode-label">
                            <span className="mode-label-icon">⚡</span>
                            Choose Your Session Mode
                            <span className="mode-label-sub">This determines how feedback is delivered</span>
                        </div>
                        <div className="mi-session-mode-cards">
                            {SESSION_MODES.map(sm => (
                                <motion.button
                                    key={sm.id}
                                    className={`mi-session-mode-card ${sessionMode === sm.id ? "active" : ""}`}
                                    style={{
                                        "--sm-color": sm.color,
                                        "--sm-rgb": sm.colorRgb,
                                        "--sm-glow": sm.borderGlow,
                                    }}
                                    onClick={() => setSessionMode(sm.id)}
                                    whileHover={{ y: -3, scale: 1.01 }}
                                    whileTap={{ scale: 0.98 }}
                                    id={`session-mode-${sm.id}`}
                                >
                                    <div className="sm-card-top">
                                        <span className="sm-emoji">{sm.emoji}</span>
                                        <div className="sm-card-titles">
                                            <div className="sm-card-title">{sm.title}</div>
                                            <div className="sm-card-tagline" style={{ color: sm.color }}>{sm.tagline}</div>
                                        </div>
                                        {sessionMode === sm.id && (
                                            <motion.div
                                                className="sm-active-check"
                                                initial={{ scale: 0 }}
                                                animate={{ scale: 1 }}
                                                style={{ color: sm.color }}
                                            >
                                                <CheckCircle size={20} />
                                            </motion.div>
                                        )}
                                    </div>
                                    <ul className="sm-card-points">
                                        {sm.points.map(pt => (
                                            <li key={pt}>
                                                <span className="sm-point-dot" style={{ background: sm.color }} />
                                                {pt}
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="sm-card-best">
                                        <span className="sm-best-label">Best for:</span> {sm.best}
                                    </div>
                                </motion.button>
                            ))}
                        </div>
                    </motion.div>

                    {/* ── MODE RAIL ── */}
                    <motion.div {...fadeUp(0.05)}>
                        <div className="mi-mode-rail-wrapper">
                            <div className="mi-mode-rail">
                                {INTERVIEW_MODES.map(mode => (
                                    <motion.button
                                        key={mode.id}
                                        className={`mi-mode-pill ${interviewMode === mode.id ? "active" : ""}`}
                                        style={{ "--mode-color": mode.color, "--mode-rgb": mode.colorRgb }}
                                        onClick={() => setInterviewMode(mode.id)}
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                    >
                                        <span className="mi-mode-pill-badge">{mode.badge}</span>
                                        <div className="mi-mode-pill-icon">{mode.icon}</div>
                                        <div className="mi-mode-pill-title">{mode.title}</div>
                                        <div className="mi-mode-pill-sub">{mode.subtitle}</div>
                                        {mode.requiresResume && (
                                            <div className="mi-mode-pill-resume-tag"><FileUp size={12} /> Requires Resume</div>
                                        )}
                                    </motion.button>
                                ))}
                            </div>
                        </div>
                    </motion.div>

                    {/* ═══════════════════════════════════════════
                        2-COLUMN BENTO GRID
                    ═══════════════════════════════════════════ */}
                    <div className="mi-bento-grid">

                        {/* STEP 1 — ROLE */}
                        <motion.div
                            className={`bento-card bento-role ${isResumeMode ? "disabled-card" : ""}`}
                            {...fadeUp(0.1)}
                        >
                            <div className="bento-card-label"><Target size={12} /> Step 1</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><Target size={20} /></span>
                                Select Your Role
                            </h3>
                            <input
                                className="mi-role-search"
                                placeholder="🔍  Search roles..."
                                value={roleSearch}
                                onChange={e => setRoleSearch(e.target.value)}
                                disabled={isResumeMode}
                            />
                            <div className="mi-role-scroll">
                                {filteredCategories.map(cat => (
                                    <div key={cat.label}>
                                        <div className="mi-role-category-label">{cat.label}</div>
                                        <div className="mi-role-chips">
                                            {cat.roles.map(r => (
                                                <button
                                                    key={r.value}
                                                    className={`mi-role-chip ${role === r.value ? "active" : ""}`}
                                                    onClick={() => setRole(r.value)}
                                                    title={r.desc}
                                                >
                                                    <span className="mi-role-chip-icon">{r.icon}</span>
                                                    {r.value}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {isResumeMode && (
                                <div className="card-overlay">
                                    <Lock size={22} /> Auto-detected from Resume
                                </div>
                            )}
                        </motion.div>

                        {/* STEP 2 — DIFFICULTY + EXP */}
                        <motion.div className="bento-card bento-difficulty" {...fadeUp(0.13)}>
                            <div className="bento-card-label"><TrendingUp size={12} /> Step 2</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><TrendingUp size={20} /></span>
                                Difficulty & Experience
                            </h3>

                            <div className="mi-sub-label">Difficulty Level</div>
                            <div className="mi-diff-tiles">
                                {DIFFICULTIES.map(d => (
                                    <button
                                        key={d.value}
                                        className={`mi-diff-tile ${difficulty === d.value ? "active" : ""}`}
                                        style={{ "--diff-c": d.color, "--diff-rgb": d.rgb }}
                                        onClick={() => setDifficulty(d.value)}
                                        id={`difficulty-${d.value.toLowerCase()}`}
                                    >
                                        <div className="mi-diff-tile-dot" />
                                        <div className="mi-diff-tile-name">{d.value}</div>
                                        <div className="mi-diff-tile-desc">{d.desc}</div>
                                    </button>
                                ))}
                            </div>

                            <div className="bento-divider" />

                            <div className="mi-sub-label">Experience Level</div>
                            <div className="mi-exp-row">
                                {EXPERIENCE_LEVELS.map(exp => (
                                    <button
                                        key={exp.value}
                                        className={`mi-exp-tile ${experienceLevel === exp.value ? "active" : ""}`}
                                        onClick={() => setExperienceLevel(exp.value)}
                                        id={`exp-${exp.value}`}
                                    >
                                        <span className="exp-em">{exp.icon}</span>
                                        <span className="exp-name">{exp.label}</span>
                                        <span className="exp-yrs">{exp.years}</span>
                                    </button>
                                ))}
                            </div>
                        </motion.div>

                        {/* STEP 3 — LENGTH + ROUND */}
                        <motion.div className="bento-card bento-questions" {...fadeUp(0.16)}>
                            <div className="bento-card-label"><ListOrdered size={12} /> Step 3</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><ListOrdered size={20} /></span>
                                Length & Round
                            </h3>

                            <div className="mi-sub-label">Number of Questions</div>
                            <div className="mi-qs-grid">
                                {QUESTION_COUNTS.map(({ n, label, time }) => (
                                    <button
                                        key={n}
                                        className={`mi-count-btn ${numQuestions === n ? "active" : ""}`}
                                        onClick={() => setNumQuestions(n)}
                                        id={`questions-${n}`}
                                    >
                                        <span className="count-num">{n}</span>
                                        <span className="count-label">{label}</span>
                                        <span className="count-time">{time}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="bento-divider" />

                            <div className="mi-sub-label">Interview Round</div>
                            <div className="mi-round-grid">
                                {INTERVIEW_ROUNDS.map(r => (
                                    <button
                                        key={r.value}
                                        className={`mi-round-btn ${interviewRound === r.value ? "active" : ""}`}
                                        onClick={() => setInterviewRound(r.value)}
                                        id={`round-${r.value}`}
                                    >
                                        <span className="mi-round-num">{r.num}</span>
                                        <span className="mi-round-btn-text">
                                            <span className="mi-round-btn-label">{r.label}</span>
                                            <span className="mi-round-btn-desc">{r.desc}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </motion.div>

                        {/* STEP 4 — FEEDBACK + COMPANY */}
                        <motion.div className="bento-card bento-feedback" {...fadeUp(0.19)}>
                            <div className="bento-card-label"><MessageSquare size={12} /> Step 4</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><MessageSquare size={20} /></span>
                                Feedback & Target
                            </h3>

                            <div className="mi-sub-label">Feedback Style</div>
                            <div className="mi-fs-row">
                                {FEEDBACK_STYLES.map(fs => (
                                    <button
                                        key={fs.value}
                                        className={`mi-fs-pill ${feedbackStyle === fs.value ? "active" : ""}`}
                                        onClick={() => setFeedbackStyle(fs.value)}
                                        id={`feedback-${fs.value.toLowerCase()}`}
                                    >
                                        <div className="mi-fs-pill-icon">{fs.icon}</div>
                                        <div className="mi-fs-pill-name">{fs.value}</div>
                                        <div className="mi-fs-pill-desc">{fs.desc}</div>
                                    </button>
                                ))}
                            </div>

                            <div className="bento-divider" />

                            <div className="mi-sub-label">Target Company Type</div>
                            <div className="mi-company-tags">
                                {COMPANY_TARGETS.map(c => (
                                    <button
                                        key={c.value}
                                        className={`mi-company-tag ${companyTarget === c.value ? "active" : ""}`}
                                        onClick={() => setCompanyTarget(c.value)}
                                        id={`company-${c.value.toLowerCase().replace(/ /g, "-")}`}
                                    >
                                        {c.label}
                                    </button>
                                ))}
                            </div>
                        </motion.div>

                        {/* RESUME SECTION */}
                        <AnimatePresence>
                            {isResumeMode && (
                                <motion.div
                                    className="bento-card bento-upload"
                                    key="resume-card"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 20 }}
                                    transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                                >
                                    <div className="bento-card-label"><FileText size={12} /> Context</div>
                                    <h3 className="bento-card-title">
                                        <span className="bento-card-icon"><FileText size={20} /></span>
                                        Resume & Job Description
                                        <span style={{ fontSize: "11px", fontWeight: 500, color: "var(--text-muted)", marginLeft: "auto" }}>Required for Resume Mode</span>
                                    </h3>
                                    <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginBottom: "16px", lineHeight: 1.6 }}>
                                        Upload your resume and paste the target JD to get hyper-personalized, resume-aware questions.
                                    </p>
                                    <div className="mi-upload-body">
                                        <div>
                                            <label htmlFor="mi-resume-upload" className="mi-file-dropzone">
                                                <div className="mi-file-dropzone-icon"><FileUp size={22} /></div>
                                                <div className="mi-file-dropzone-title">{resumeFile ? resumeFile.name : "Upload Resume"}</div>
                                                <div className="mi-file-dropzone-hint">{resumeFile ? "✓ File selected" : "PDF, DOCX, TXT"}</div>
                                            </label>
                                            <input type="file" id="mi-resume-upload" accept=".pdf,.docx,.txt" style={{ display: "none" }} onChange={e => setResumeFile(e.target.files[0])} />
                                        </div>
                                        <textarea
                                            className="mi-textarea"
                                            placeholder="Paste target job description here..."
                                            value={jobDescription}
                                            onChange={e => setJobDescription(e.target.value)}
                                        />
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                    </div>

                    {/* PERMISSIONS */}
                    <motion.div className="mi-permissions" {...fadeUp(0.28)}>
                        <div className="mi-permissions-card">
                            <div className="permissions-hint">
                                <strong>Device Permissions</strong>
                                <span>Camera and mic needed for face + voice analysis</span>
                            </div>
                            <div className="permissions-badges">
                                <div className={`permission-badge ${cameraReady ? "ready" : ""}`}>
                                    {cameraReady ? <CheckCircle size={18} color="#22c55e" /> : <Camera size={18} />}
                                    Camera&nbsp;
                                    <span style={{ fontWeight: 800, fontSize: "10.5px" }}>{cameraReady ? "Ready" : "Not checked"}</span>
                                </div>
                                <div className={`permission-badge ${micReady ? "ready" : ""}`}>
                                    {micReady ? <CheckCircle size={18} color="#22c55e" /> : <Mic size={18} />}
                                    Microphone&nbsp;
                                    <span style={{ fontWeight: 800, fontSize: "10.5px" }}>{micReady ? "Ready" : "Not checked"}</span>
                                </div>
                            </div>
                            <button className="mi-check-btn" onClick={() => runDeviceCheck()} disabled={checking} id="check-permissions-btn">
                                {checking
                                    ? <><span className="spinner-sm" /> Checking...</>
                                    : cameraReady && micReady
                                        ? <><CheckCircle size={18} /> All Ready</>
                                        : <><Search size={18} /> Check Permissions</>
                                }
                            </button>
                        </div>
                    </motion.div>

                    {/* SUMMARY + START */}
                    <motion.div className="mi-start-section" {...fadeUp(0.32)}>
                        <div className="mi-summary">
                            {[
                                { label: "Session", value: activeSessionMode?.title, color: activeSessionMode?.color },
                                { label: "Mode", value: activeMode?.title },
                                { label: "Role", value: role },
                                { label: "Level", value: EXPERIENCE_LEVELS.find(e => e.value === experienceLevel)?.label },
                                { label: "Round", value: INTERVIEW_ROUNDS.find(r => r.value === interviewRound)?.label },
                                { label: "Difficulty", value: difficulty },
                                { label: "Questions", value: numQuestions },
                                { label: "Target", value: companyTarget },
                            ].map(chip => (
                                <div key={chip.label} className="summary-chip" style={chip.color ? { borderColor: chip.color, color: chip.color } : {}}>
                                    <span className="summary-label">{chip.label}</span>
                                    <span className="summary-value">{chip.value}</span>
                                </div>
                            ))}
                        </div>

                        <motion.button
                            className="mi-start-btn"
                            onClick={handleStart}
                            id="start-interview-btn"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            <span className="start-icon"><Rocket size={22} /></span>
                            Start Interview
                            <span className="start-arrow"><ArrowRight size={22} /></span>
                        </motion.button>

                        <p className="mi-disclaimer">
                            AI analyzes your expressions, voice, and answer quality in real-time.
                            No recordings are stored permanently.
                        </p>
                    </motion.div>

                </section>
            </div>
            <AnimatePresence>
                {showDevicePopup && (
                    <motion.div
                        className="mi-device-popup-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div
                            className="mi-device-popup"
                            initial={{ opacity: 0, y: 30, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 20, scale: 0.98 }}
                            transition={{ type: "spring", stiffness: 240, damping: 24 }}
                        >
                            <div className="mi-device-popup-head">
                                <div>
                                    <span className="mi-device-popup-kicker">Pre-flight Check</span>
                                    <h3>Test your camera and microphone</h3>
                                    <p>Make sure both devices are working before you enter the interview room.</p>
                                </div>
                                <button className="mi-device-popup-close" onClick={handleCloseDevicePopup} aria-label="Close device check">
                                    ×
                                </button>
                            </div>

                            <div className="mi-device-popup-body">
                                <div className="mi-device-preview">
                                    <video
                                        ref={previewVideoRef}
                                        className="mi-device-preview-video"
                                        autoPlay
                                        muted
                                        playsInline
                                    />
                                    {!cameraReady && (
                                        <div className="mi-device-preview-empty">
                                            <Camera size={26} />
                                            <span>{checking ? "Starting camera preview..." : "Camera preview unavailable"}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="mi-device-status-panel">
                                    <div className={`mi-device-status-item ${cameraReady ? "ready" : ""}`}>
                                        <div className="mi-device-status-icon">
                                            {cameraReady ? <CheckCircle size={18} /> : <Camera size={18} />}
                                        </div>
                                        <div>
                                            <strong>Camera</strong>
                                            <span>{cameraReady ? "Preview is live and ready." : "Waiting for permission."}</span>
                                        </div>
                                    </div>

                                    <div className={`mi-device-status-item ${micReady ? "ready" : ""}`}>
                                        <div className="mi-device-status-icon">
                                            {micReady ? <CheckCircle size={18} /> : <Mic size={18} />}
                                        </div>
                                        <div>
                                            <strong>Microphone</strong>
                                            <span>{micReady ? "Input detected successfully." : "Waiting for permission."}</span>
                                        </div>
                                    </div>

                                    <div className="mi-mic-meter">
                                        <div className="mi-mic-meter-label">
                                            <span>Mic activity</span>
                                            <strong>{micLevel}%</strong>
                                        </div>
                                        <div className="mi-mic-meter-track">
                                            <motion.div
                                                className="mi-mic-meter-fill"
                                                animate={{ width: `${micLevel}%` }}
                                                transition={{ duration: 0.18 }}
                                            />
                                        </div>
                                    </div>

                                    {deviceError && <div className="mi-device-error">{deviceError}</div>}
                                </div>
                            </div>

                            <div className="mi-device-popup-actions">
                                <button className="mi-device-secondary-btn" onClick={() => runDeviceCheck()} disabled={checking}>
                                    {checking ? "Checking..." : "Retry Test"}
                                </button>
                                <button
                                    className="mi-device-primary-btn"
                                    onClick={handleEnterInterviewRoom}
                                    disabled={checking || !cameraReady || !micReady}
                                >
                                    Continue to Interview
                                    <ArrowRight size={18} />
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
            <Footer />
        </>
    );
};

export default MockInterviewSetup;
