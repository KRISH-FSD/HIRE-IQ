import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import Scene3D from "../../components/Scene3D/Scene3D";
import "./MockInterviewSetup.css";

const ROLES = [
    { value: "Software Engineer", icon: "💻", desc: "DSA, System Design, Coding" },
    { value: "Data Scientist", icon: "📊", desc: "ML, Statistics, Python" },
    { value: "Product Manager", icon: "📋", desc: "Strategy, Metrics, Leadership" },
    { value: "DevOps Engineer", icon: "⚙️", desc: "CI/CD, Cloud, Infrastructure" },
];

const DIFFICULTIES = [
    { value: "Easy", color: "#22c55e", icon: "🟢", desc: "Warm-up level" },
    { value: "Medium", color: "#eab308", icon: "🟡", desc: "Interview standard" },
    { value: "Hard", color: "#ef4444", icon: "🔴", desc: "FAANG difficulty" },
];

const FEEDBACK_STYLES = [
    { value: "FAANG", icon: "🏢", desc: "Rigorous & technical" },
    { value: "Startup", icon: "🚀", desc: "Casual & culture-fit" },
    { value: "Corporate", icon: "🏛️", desc: "Formal & structured" },
];

const QUESTION_COUNTS = [3, 5, 10];

const FEATURES = [
    { icon: "🧠", title: "AI-Powered Analysis", desc: "Real-time evaluation using advanced machine learning" },
    { icon: "📹", title: "Facial Expression", desc: "Live emotion & eye contact tracking via webcam" },
    { icon: "🎯", title: "Smart Questions", desc: "Role-specific questions tailored to your level" },
    { icon: "📊", title: "Detailed Reports", desc: "Comprehensive performance breakdown after each session" },
];

const MockInterviewSetup = () => {
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();

    const [role, setRole] = useState("Software Engineer");
    const [difficulty, setDifficulty] = useState("Medium");
    const [numQuestions, setNumQuestions] = useState(5);
    const [feedbackStyle, setFeedbackStyle] = useState("FAANG");
    const [cameraReady, setCameraReady] = useState(false);
    const [micReady, setMicReady] = useState(false);
    const [checking, setChecking] = useState(false);
    const [showRoleDropdown, setShowRoleDropdown] = useState(false);
    const dropdownRef = useRef(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClick = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowRoleDropdown(false);
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    // Check camera and mic permissions
    const checkPermissions = async () => {
        setChecking(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setCameraReady(true);
            setMicReady(true);
            stream.getTracks().forEach((t) => t.stop());
        } catch (err) {
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                setCameraReady(true);
                videoStream.getTracks().forEach((t) => t.stop());
            } catch { setCameraReady(false); }
            try {
                const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                setMicReady(true);
                audioStream.getTracks().forEach((t) => t.stop());
            } catch { setMicReady(false); }
        }
        setChecking(false);
    };

    const handleStart = () => {
        if (!isAuthenticated) {
            alert("Please log in to start a mock interview.");
            return;
        }
        navigate("/interview/room", {
            state: { role, difficulty, numQuestions, feedbackStyle },
        });
    };

    const selectedRole = ROLES.find((r) => r.value === role);

    // Text animation variants
    const letterVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: (i) => ({
            opacity: 1,
            y: 0,
            transition: { delay: i * 0.04, duration: 0.5, ease: "easeOut" },
        }),
    };

    const heroTitle = "Mock Interview with AI";

    return (
        <>
            <Navbar />
            <div className="mi-setup-page">
                <Scene3D />

                {/* ═══════════════════════════════════════
                    HERO SECTION
                ═══════════════════════════════════════ */}
                <section className="mi-hero">
                    <motion.div
                        className="mi-hero-content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8 }}
                    >
                        <div className="mi-badges">
                            <motion.span
                                className="badge badge-purple"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 }}
                            >
                                ✨ AI-Powered
                            </motion.span>
                            <motion.span
                                className="badge badge-blue"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.4 }}
                            >
                                🎯 Multi-Modal Analysis
                            </motion.span>
                        </div>

                        <h1 className="mi-hero-title">
                            {heroTitle.split("").map((char, i) => (
                                <motion.span
                                    key={i}
                                    custom={i}
                                    variants={letterVariants}
                                    initial="hidden"
                                    animate="visible"
                                    className={char === " " ? "space" : ""}
                                >
                                    {char === " " ? "\u00A0" : char}
                                </motion.span>
                            ))}
                        </h1>

                        <motion.p
                            className="mi-hero-subtitle"
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8, duration: 0.6 }}
                        >
                            Practice interviews with real-time facial analysis, voice evaluation,
                            and AI-powered feedback. Get interview-ready in minutes.
                        </motion.p>

                        <motion.div
                            className="mi-hero-cta"
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.0, duration: 0.5 }}
                        >
                            <a href="#setup" className="mi-hero-btn">
                                <span>Get Started</span>
                                <span className="btn-arrow">→</span>
                            </a>
                            <a href="#features" className="mi-hero-btn-outline">
                                How It Works
                            </a>
                        </motion.div>
                    </motion.div>

                    {/* Floating 3D mockup */}
                    <motion.div
                        className="mi-hero-visual"
                        initial={{ opacity: 0, x: 40, rotateY: -15 }}
                        animate={{ opacity: 1, x: 0, rotateY: 0 }}
                        transition={{ delay: 0.5, duration: 1, ease: "easeOut" }}
                    >
                        <div className="mi-mockup-card">
                            <div className="mockup-header">
                                <div className="mockup-dots">
                                    <span></span><span></span><span></span>
                                </div>
                                <span className="mockup-title">Interview Room</span>
                            </div>
                            <div className="mockup-body">
                                <div className="mockup-webcam">
                                    <div className="mockup-emoji">🎯</div>
                                    <div className="mockup-badge-1">😊 Confident — 89%</div>
                                    <div className="mockup-badge-2">👁️ Eye Contact: Good</div>
                                </div>
                                <div className="mockup-stats">
                                    <div className="mockup-stat">
                                        <span>Confidence</span>
                                        <div className="mockup-bar"><div className="mockup-bar-fill" style={{ width: "85%" }}></div></div>
                                    </div>
                                    <div className="mockup-stat">
                                        <span>Eye Contact</span>
                                        <div className="mockup-bar"><div className="mockup-bar-fill" style={{ width: "92%" }}></div></div>
                                    </div>
                                    <div className="mockup-stat">
                                        <span>Posture</span>
                                        <div className="mockup-bar"><div className="mockup-bar-fill" style={{ width: "78%" }}></div></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </section>

                {/* ═══════════════════════════════════════
                    FEATURES STRIP
                ═══════════════════════════════════════ */}
                <section className="mi-features" id="features">
                    {FEATURES.map((f, i) => (
                        <motion.div
                            key={f.title}
                            className="mi-feature-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                        >
                            <span className="feature-icon">{f.icon}</span>
                            <h4 className="feature-title">{f.title}</h4>
                            <p className="feature-desc">{f.desc}</p>
                        </motion.div>
                    ))}
                </section>

                {/* ═══════════════════════════════════════
                    SETUP FORM
                ═══════════════════════════════════════ */}
                <section className="mi-setup-section" id="setup">
                    <motion.div
                        className="mi-section-header"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                    >
                        <h2 className="mi-section-title">
                            Configure Your <span className="gradient-text">Session</span>
                        </h2>
                        <p className="mi-section-desc">
                            Customize your interview experience to match your goals
                        </p>
                    </motion.div>

                    <div className="mi-setup-grid">
                        {/* ── ROLE SELECTOR ── */}
                        <motion.div
                            className="mi-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                        >
                            <h3 className="mi-card-title">🎯 Select Role</h3>
                            <div className="mi-role-selector" ref={dropdownRef}>
                                <button
                                    className="mi-role-trigger"
                                    onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                                    id="role-selector-trigger"
                                >
                                    <span className="role-icon">{selectedRole?.icon}</span>
                                    <div className="role-info">
                                        <span className="role-name">{role}</span>
                                        <span className="role-desc">{selectedRole?.desc}</span>
                                    </div>
                                    <span className={`dropdown-arrow ${showRoleDropdown ? "open" : ""}`}>▾</span>
                                </button>

                                <AnimatePresence>
                                    {showRoleDropdown && (
                                        <motion.div
                                            className="mi-role-dropdown"
                                            initial={{ opacity: 0, y: -8, scale: 0.96 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: -8, scale: 0.96 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            {ROLES.map((r) => (
                                                <button
                                                    key={r.value}
                                                    className={`role-option ${role === r.value ? "active" : ""}`}
                                                    onClick={() => { setRole(r.value); setShowRoleDropdown(false); }}
                                                    id={`role-option-${r.value.replace(/\s/g, '-').toLowerCase()}`}
                                                >
                                                    <span className="role-icon">{r.icon}</span>
                                                    <div>
                                                        <span className="role-name">{r.value}</span>
                                                        <span className="role-desc">{r.desc}</span>
                                                    </div>
                                                </button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </motion.div>

                        {/* ── DIFFICULTY ── */}
                        <motion.div
                            className="mi-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.15 }}
                        >
                            <h3 className="mi-card-title">📈 Difficulty Level</h3>
                            <div className="mi-toggle-group" id="difficulty-toggle">
                                {DIFFICULTIES.map((d) => (
                                    <button
                                        key={d.value}
                                        className={`mi-toggle-btn ${difficulty === d.value ? "active" : ""}`}
                                        style={difficulty === d.value ? { "--active-color": d.color } : {}}
                                        onClick={() => setDifficulty(d.value)}
                                        id={`difficulty-${d.value.toLowerCase()}`}
                                    >
                                        <span className="toggle-icon">{d.icon}</span>
                                        <span className="toggle-label">{d.value}</span>
                                        <span className="toggle-desc">{d.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </motion.div>

                        {/* ── QUESTION COUNT ── */}
                        <motion.div
                            className="mi-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.2 }}
                        >
                            <h3 className="mi-card-title">🔢 Number of Questions</h3>
                            <div className="mi-slider-group" id="question-count-slider">
                                {QUESTION_COUNTS.map((n) => (
                                    <button
                                        key={n}
                                        className={`mi-count-btn ${numQuestions === n ? "active" : ""}`}
                                        onClick={() => setNumQuestions(n)}
                                        id={`questions-${n}`}
                                    >
                                        <span className="count-num">{n}</span>
                                        <span className="count-label">
                                            {n === 3 ? "Quick" : n === 5 ? "Standard" : "Deep Dive"}
                                        </span>
                                        <span className="count-time">~{n * 2.5} min</span>
                                    </button>
                                ))}
                            </div>
                        </motion.div>

                        {/* ── FEEDBACK STYLE ── */}
                        <motion.div
                            className="mi-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.25 }}
                        >
                            <h3 className="mi-card-title">🎭 Feedback Style</h3>
                            <div className="mi-toggle-group" id="feedback-style-toggle">
                                {FEEDBACK_STYLES.map((fs) => (
                                    <button
                                        key={fs.value}
                                        className={`mi-toggle-btn ${feedbackStyle === fs.value ? "active" : ""}`}
                                        onClick={() => setFeedbackStyle(fs.value)}
                                        id={`feedback-${fs.value.toLowerCase()}`}
                                    >
                                        <span className="toggle-icon">{fs.icon}</span>
                                        <span className="toggle-label">{fs.value}</span>
                                        <span className="toggle-desc">{fs.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    </div>

                    {/* ── Permissions Check ── */}
                    <motion.div
                        className="mi-permissions"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.3 }}
                    >
                        <div className="mi-card mi-permissions-card">
                            <h3 className="mi-card-title">🔒 Device Permissions</h3>
                            <p className="permissions-hint">Camera and mic are needed for face + voice analysis</p>
                            <div className="permissions-row">
                                <div className={`permission-item ${cameraReady ? "ready" : ""}`}>
                                    <span className="perm-icon">{cameraReady ? "✅" : "📷"}</span>
                                    <span className="perm-label">Camera</span>
                                    <span className={`perm-status ${cameraReady ? "ok" : ""}`}>
                                        {cameraReady ? "Ready" : "Not checked"}
                                    </span>
                                </div>
                                <div className={`permission-item ${micReady ? "ready" : ""}`}>
                                    <span className="perm-icon">{micReady ? "✅" : "🎙️"}</span>
                                    <span className="perm-label">Microphone</span>
                                    <span className={`perm-status ${micReady ? "ok" : ""}`}>
                                        {micReady ? "Ready" : "Not checked"}
                                    </span>
                                </div>
                                <button
                                    className="mi-check-btn"
                                    onClick={checkPermissions}
                                    disabled={checking}
                                    id="check-permissions-btn"
                                >
                                    {checking ? (
                                        <><span className="spinner-sm"></span> Checking...</>
                                    ) : cameraReady && micReady ? (
                                        "✅ All Ready"
                                    ) : (
                                        "🔍 Check Permissions"
                                    )}
                                </button>
                            </div>
                        </div>
                    </motion.div>

                    {/* ── Summary + Start ── */}
                    <motion.div
                        className="mi-start-section"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.35 }}
                    >
                        <div className="mi-summary">
                            <div className="summary-chip">
                                <span className="summary-label">Role</span>
                                <span className="summary-value">{role}</span>
                            </div>
                            <div className="summary-chip">
                                <span className="summary-label">Difficulty</span>
                                <span className="summary-value">{difficulty}</span>
                            </div>
                            <div className="summary-chip">
                                <span className="summary-label">Questions</span>
                                <span className="summary-value">{numQuestions}</span>
                            </div>
                            <div className="summary-chip">
                                <span className="summary-label">Style</span>
                                <span className="summary-value">{feedbackStyle}</span>
                            </div>
                        </div>

                        <motion.button
                            className="mi-start-btn"
                            onClick={handleStart}
                            id="start-interview-btn"
                            whileHover={{ scale: 1.03, y: -3 }}
                            whileTap={{ scale: 0.98 }}
                        >
                            <span className="start-icon">🚀</span>
                            Start Interview
                            <span className="start-arrow">→</span>
                        </motion.button>

                        <p className="mi-disclaimer">
                            AI analyzes your expressions, voice, and answer quality in real-time.
                            No recordings are stored permanently.
                        </p>
                    </motion.div>
                </section>
            </div>
            <Footer />
        </>
    );
};

export default MockInterviewSetup;
