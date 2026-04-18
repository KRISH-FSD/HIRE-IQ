import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { 
    Sparkles, Target, Brain, Video, BarChart4, ClipboardList, 
    Settings, Rocket, Building2, Library, TrendingUp, 
    ListOrdered, MessageSquare, Lock, CheckCircle2, Camera, 
    Mic, Search, ArrowRight, Code, Circle, Smile, Eye, ChevronDown,
    Server, Cloud, Shield, Smartphone, Bug, FileUp, FileText
} from "lucide-react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./MockInterviewSetup.css";
import GlassDropdown from "../../components/GlassDropdown/GlassDropdown";

const ROLES = [
    { value: "Software Engineer", icon: <Code size={20} />, desc: "DSA, System Design" },
    { value: "Frontend Developer", icon: <Code size={20} />, desc: "React, UI/UX, Web" },
    { value: "Backend Developer", icon: <Settings size={20} />, desc: "APIs, Databases, Node" },
    { value: "Full Stack Developer", icon: <Code size={20} />, desc: "End-to-End mastery" },
    { value: "Data Scientist", icon: <BarChart4 size={20} />, desc: "ML, Statistics, Big Data" },
    { value: "Machine Learning Engineer", icon: <Brain size={20} />, desc: "Deep Learning, AI" },
    { value: "DevOps Engineer", icon: <Settings size={20} />, desc: "CI/CD, Kubernetes" },
    { value: "Cloud Architect", icon: <Cloud size={20} />, desc: "AWS, Azure, Scalability" },
    { value: "Cybersecurity Analyst", icon: <Shield size={20} />, desc: "Security, Audits, Networks" },
    { value: "Product Manager", icon: <ClipboardList size={20} />, desc: "Strategy, Roadmaps" },
    { value: "UI/UX Designer", icon: <Eye size={20} />, desc: "Prototyping, User Research" },
    { value: "Mobile Developer", icon: <Smartphone size={20} />, desc: "iOS, Android, React Native" },
    { value: "QA Engineer", icon: <Bug size={20} />, desc: "Testing, Automation" }
];

const DIFFICULTIES = [
    { value: "Easy", color: "#22c55e", icon: <Circle size={14} fill="#22c55e" />, desc: "Warm-up level" },
    { value: "Medium", color: "#eab308", icon: <Circle size={14} fill="#eab308" />, desc: "Interview standard" },
    { value: "Hard", color: "#ef4444", icon: <Circle size={14} fill="#ef4444" />, desc: "FAANG difficulty" },
];

const FEEDBACK_STYLES = [
    { value: "FAANG", icon: <Building2 size={20} />, desc: "Rigorous & technical" },
    { value: "Startup", icon: <Rocket size={20} />, desc: "Casual & culture-fit" },
    { value: "Corporate", icon: <Library size={20} />, desc: "Formal & structured" },
];

const QUESTION_COUNTS = [3, 5, 10];

const FEATURES = [
    { icon: <Brain size={24} />, title: "AI-Powered Analysis", desc: "Real-time evaluation using advanced machine learning" },
    { icon: <Video size={24} />, title: "Facial Expression", desc: "Live emotion & eye contact tracking via webcam" },
    { icon: <Target size={24} />, title: "Smart Questions", desc: "Role-specific questions tailored to your level" },
    { icon: <BarChart4 size={24} />, title: "Detailed Reports", desc: "Comprehensive performance breakdown after each session" },
];

const MockInterviewSetup = () => {
    const navigate = useNavigate();
    const { isLightMode } = useTheme();
    const { isAuthenticated } = useAuth();

    const [role, setRole] = useState("Software Engineer");
    const [difficulty, setDifficulty] = useState("Medium");
    const [numQuestions, setNumQuestions] = useState(5);
    const [feedbackStyle, setFeedbackStyle] = useState("FAANG");
    const [interviewMode, setInterviewMode] = useState("domain"); // 'domain' or 'resume'
    const [resumeFile, setResumeFile] = useState(null);
    const [jobDescription, setJobDescription] = useState("");
    const [cameraReady, setCameraReady] = useState(false);
    const [micReady, setMicReady] = useState(false);
    const [checking, setChecking] = useState(false);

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
        if (interviewMode === "resume" && !resumeFile) {
            alert("Please upload your resume to start a Resume Interview.");
            return;
        }
        navigate("/interview/room", {
            state: { role, difficulty, numQuestions, feedbackStyle, resumeFile, jobDescription, interviewMode },
        });
    };

    const handleRoleChange = (e) => {
        setRole(e.target.value);
    };

    const ROLE_OPTIONS = ROLES.map(r => r.value);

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
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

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
                                <Sparkles size={14} style={{ marginRight: '6px' }} /> AI-Powered
                            </motion.span>
                            <motion.span
                                className="badge badge-blue"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.4 }}
                            >
                                <Target size={14} style={{ marginRight: '6px' }} /> Multi-Modal Analysis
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
                                <span className="btn-arrow"><ArrowRight size={18} /></span>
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
                                    <div className="mockup-emoji"><Target size={32} color="#7c3aed" /></div>
                                    <div className="mockup-badge-1"><Smile size={14} /> Confident — 89%</div>
                                    <div className="mockup-badge-2"><Eye size={14} /> Eye Contact: Good</div>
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

                        {/* ── MODE SWITCHER ── */}
                        <div className="mi-mode-tabs">
                            <button 
                                className={`mi-mode-tab ${interviewMode === "domain" ? "active" : ""}`}
                                onClick={() => setInterviewMode("domain")}
                            >
                                <div className="mode-tab-content">
                                    <Target size={20} />
                                    <div className="mode-tab-text">
                                        <span className="mode-title">Domain Practice</span>
                                        <span className="mode-subtitle">Pick a role & start</span>
                                    </div>
                                </div>
                            </button>
                            <button 
                                className={`mi-mode-tab ${interviewMode === "resume" ? "active" : ""}`}
                                onClick={() => setInterviewMode("resume")}
                            >
                                <div className="mode-tab-content">
                                    <FileText size={20} />
                                    <div className="mode-tab-text">
                                        <span className="mode-title">Resume Interview</span>
                                        <span className="mode-subtitle">Context-aware Q&A</span>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </motion.div>

                    <div className="mi-setup-grid">
                        {/* ── ROLE SELECTOR ── */}
                        <motion.div
                            className={`mi-card ${interviewMode === "resume" ? "disabled-card" : ""}`}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                        >
                            <h3 className="mi-card-title"><Target size={20} className="mi-card-icon" /> Select Role</h3>
                            <div className="mi-dropdown-wrapper">
                                <GlassDropdown
                                    icon={Code}
                                    options={ROLE_OPTIONS}
                                    value={role}
                                    name="role"
                                    onChange={handleRoleChange}
                                    placeholder="Choose your target role"
                                />
                            </div>
                            {interviewMode === "resume" && (
                                <div className="card-overlay">
                                    <Lock size={16} /> Auto-detected from Resume
                                </div>
                            )}
                        </motion.div>

                        {/* ── DIFFICULTY ── */}
                        <motion.div
                            className="mi-card"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.15 }}
                        >
                            <h3 className="mi-card-title"><TrendingUp size={20} className="mi-card-icon" /> Difficulty Level</h3>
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
                            <h3 className="mi-card-title"><ListOrdered size={20} className="mi-card-icon" /> Number of Questions</h3>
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
                            <h3 className="mi-card-title"><MessageSquare size={20} className="mi-card-icon" /> Feedback Style</h3>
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

                        {/* ── CONTEXT (RESUME FOCUS) ── */}
                        <motion.div
                            className={`mi-card mi-card-full ${interviewMode === "domain" ? "disabled-card" : ""}`}
                            style={{ gridColumn: "1 / -1" }}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.3 }}
                        >
                            <h3 className="mi-card-title"><FileText size={20} className="mi-card-icon" /> Upload Context (Required for Resume Mode)</h3>
                            <p className="context-desc" style={{ fontSize: "0.85rem", color: "var(--light-text)", marginBottom: "1rem" }}>
                                Upload your resume and job description to get hyper-personalized questions.
                            </p>
                            <div className="mi-context-row" style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "flex-start" }}>
                                <div className="mi-context-file" style={{ flex: "1 1 300px" }}>
                                    <label htmlFor="mi-resume-upload" className="mi-file-upload-label" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "1rem", border: "1px dashed var(--border-color)", borderRadius: "8px", cursor: "pointer", background: "var(--bg-card)", transition: "all 0.2s" }}>
                                        <FileUp size={24} color="var(--primary-color)" />
                                        <div style={{ display: "flex", flexDirection: "column" }}>
                                            <span style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-main)" }}>Upload Resume</span>
                                            <span style={{ fontSize: "0.8rem", color: "var(--light-text)" }}>{resumeFile ? resumeFile.name : "PDF, DOCX, TXT"}</span>
                                        </div>
                                    </label>
                                    <input 
                                        type="file" 
                                        id="mi-resume-upload" 
                                        accept=".pdf,.docx,.txt" 
                                        style={{ display: "none" }} 
                                        onChange={(e) => setResumeFile(e.target.files[0])}
                                        disabled={interviewMode === "domain"}
                                    />
                                </div>
                                <div className="mi-context-jd" style={{ flex: "2 1 400px" }}>
                                    <textarea 
                                        className="mi-textarea" 
                                        placeholder="Paste Target Job Description here..."
                                        value={jobDescription}
                                        onChange={(e) => setJobDescription(e.target.value)}
                                        style={{ width: "100%", minHeight: "80px", padding: "0.75rem", borderRadius: "8px", border: "1px solid var(--border-color)", background: "var(--bg-card)", color: "var(--text-main)", resize: "vertical", fontFamily: "inherit" }}
                                        disabled={interviewMode === "domain"}
                                    />
                                </div>
                            </div>
                            {interviewMode === "domain" && (
                                <div className="card-overlay">
                                    <Lock size={16} /> Included only in Resume Mode
                                </div>
                            )}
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
                            <h3 className="mi-card-title"><Lock size={20} className="mi-card-icon" /> Device Permissions</h3>
                            <p className="permissions-hint">Camera and mic are needed for face + voice analysis</p>
                            <div className="permissions-row">
                                <div className={`permission-item ${cameraReady ? "ready" : ""}`}>
                                    <span className="perm-icon">{cameraReady ? <CheckCircle2 size={18} color="#22c55e" /> : <Camera size={18} />}</span>
                                    <span className="perm-label">Camera</span>
                                    <span className={`perm-status ${cameraReady ? "ok" : ""}`}>
                                        {cameraReady ? "Ready" : "Not checked"}
                                    </span>
                                </div>
                                <div className={`permission-item ${micReady ? "ready" : ""}`}>
                                    <span className="perm-icon">{micReady ? <CheckCircle2 size={18} color="#22c55e" /> : <Mic size={18} />}</span>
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
                                        <><CheckCircle2 size={18} /> All Ready</>
                                    ) : (
                                        <><Search size={18} /> Check Permissions</>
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
                            <span className="start-icon"><Rocket size={20} /></span>
                            Start Interview
                            <span className="start-arrow"><ArrowRight size={20} /></span>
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
