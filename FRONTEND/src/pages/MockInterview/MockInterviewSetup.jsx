import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import gsap from "gsap";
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
    { id: "domain", icon: <Target size={22} />, title: "Domain Practice", subtitle: "Role-specific technical questions", badge: "Most Popular", color: "#7c3aed", colorRgb: "124 58 237", requiresResume: false },
    { id: "resume", icon: <FileText size={22} />, title: "Resume-Based", subtitle: "Deep-dive on YOUR experience", badge: "Hyper-Personal", color: "#2563eb", colorRgb: "37 99 235", requiresResume: true },
    { id: "hr", icon: <Briefcase size={22} />, title: "HR Round", subtitle: "Culture, motivation & compensation", badge: "Culture Fit", color: "#d97706", colorRgb: "217 119 6", requiresResume: false },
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
    const [toast, setToast] = useState(null);
    const [summaryMode, setSummaryMode] = useState("floating");
    const toastTimerRef = useRef(null);
    const setupRef = useRef(null);
    const layoutRef = useRef(null);
    const summaryRef = useRef(null);

    const showToast = useCallback((message, type = "error") => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToast({ message, type });
        toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    }, []);

    const handleStart = () => {
        if (!isAuthenticated) { showToast("Please log in to start a mock interview.", "error"); return; }
        if (interviewMode === "resume" && !resumeFile) { showToast("Please upload your resume for Resume-Based mode.", "error"); return; }
        navigate("/interview/room", { state: { role, difficulty, numQuestions, resumeFile, jobDescription, interviewMode } });
    };

    const filteredCategories = useMemo(() => {
        if (!roleSearch.trim()) return ROLE_CATEGORIES;
        return ROLE_CATEGORIES.map(c => ({
            ...c,
            roles: c.roles.filter(r => r.value.toLowerCase().includes(roleSearch.toLowerCase()))
        })).filter(c => c.roles.length > 0);
    }, [roleSearch]);

    const activeMode = INTERVIEW_MODES.find(m => m.id === interviewMode);
    const isResumeMode = interviewMode === "resume";
    const showRoleCard = !isResumeMode;

    useEffect(() => {
        const updateSummaryMode = () => {
            if (window.innerWidth <= 1024 || !layoutRef.current || !summaryRef.current) {
                setSummaryMode("static");
                return;
            }

            const layoutRect = layoutRef.current.getBoundingClientRect();
            const summaryRect = summaryRef.current.getBoundingClientRect();
            const stickyTop = 92;
            const summaryHeight = summaryRect.height;
            const layoutBottomLimit = layoutRect.bottom - 24;

            if (layoutBottomLimit <= stickyTop + summaryHeight) {
                setSummaryMode("docked");
                return;
            }

            setSummaryMode("floating");
        };

        updateSummaryMode();
        window.addEventListener("scroll", updateSummaryMode, { passive: true });
        window.addEventListener("resize", updateSummaryMode);

        return () => {
            window.removeEventListener("scroll", updateSummaryMode);
            window.removeEventListener("resize", updateSummaryMode);
        };
    }, []);

    useEffect(() => {
        if (!setupRef.current) return;

        const ctx = gsap.context(() => {
            gsap.fromTo(
                ".mi-setup-hero-anim",
                { opacity: 0, y: 20 },
                { opacity: 1, y: 0, duration: 0.55, ease: "power3.out", stagger: 0.08 }
            );

            gsap.fromTo(
                ".mi-mode-pill",
                { opacity: 0, y: 18, scale: 0.985 },
                { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "power3.out", stagger: 0.06, delay: 0.04 }
            );

            gsap.fromTo(
                ".mi-setup-card-anim",
                { opacity: 0, y: 26, scale: 0.985 },
                { opacity: 1, y: 0, scale: 1, duration: 0.58, ease: "power3.out", stagger: 0.08, delay: 0.08 }
            );
        }, setupRef);

        return () => ctx.revert();
    }, []);

    useEffect(() => {
        if (!setupRef.current) return;

        const ctx = gsap.context(() => {
            gsap.fromTo(
                ".mi-setup-card-anim",
                { opacity: 0, y: 22, scale: 0.985 },
                { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "power3.out", stagger: 0.06, overwrite: "auto" }
            );

            gsap.fromTo(
                ".mi-start-card",
                { opacity: 0, x: 18 },
                { opacity: 1, x: 0, duration: 0.38, ease: "power3.out", overwrite: "auto" }
            );
        }, setupRef);

        return () => ctx.revert();
    }, [interviewMode]);

    return (
        <>
            <Navbar />
            <div className="mi-setup-page" ref={setupRef}>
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
                    <div className="mi-setup-intro">

                    {/* ── HEADER ── */}
                    <motion.div className="mi-section-header mi-setup-hero-anim" {...fadeUp(0)}>
                        <h2 className="mi-section-title">Configure Your <span className="gradient-text">Session</span></h2>
                        <p className="mi-section-desc">Pick your interview mode and customize every detail</p>
                    </motion.div>

                    {/* ── MODE RAIL ── */}
                    <motion.div className="mi-mode-rail-shell" {...fadeUp(0.05)}>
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
                    </div>

                    {/* ═══════════════════════════════════════════
                        2-COLUMN BENTO GRID
                    ═══════════════════════════════════════════ */}
                    <div className="mi-config-layout" ref={layoutRef}>
                        <div className="mi-config-main">
                            <div className="mi-bento-grid">

                        {/* STEP 1 — ROLE */}
                        <AnimatePresence mode="popLayout">
                        {showRoleCard && (
                        <motion.div
                            key="role-card"
                            className="bento-card bento-role mi-setup-card-anim"
                            initial={{ opacity: 0, y: 20, scale: 0.985 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 16, scale: 0.985 }}
                            transition={{ duration: 0.32, ease: "easeOut" }}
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
                        </motion.div>
                        )}
                        </AnimatePresence>

                        {/* STEP 2 — DIFFICULTY + EXP */}
                        <motion.div className="bento-card bento-difficulty mi-setup-card-anim" {...fadeUp(0.13)}>
                            <div className="bento-card-label"><TrendingUp size={12} /> Step 2</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><TrendingUp size={20} /></span>
                                Difficulty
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

                        </motion.div>

                        {/* STEP 3 — LENGTH + ROUND */}
                        <motion.div className="bento-card bento-questions mi-setup-card-anim" {...fadeUp(0.16)}>
                            <div className="bento-card-label"><ListOrdered size={12} /> Step 3</div>
                            <h3 className="bento-card-title">
                                <span className="bento-card-icon"><ListOrdered size={20} /></span>
                                Number of Questions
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
                        </motion.div>

                        {/* STEP 4 — FEEDBACK + COMPANY */}
                        

                        {/* RESUME SECTION */}
                        <AnimatePresence>
                            {isResumeMode && (
                                <motion.div
                                    className="bento-card bento-upload mi-setup-card-anim"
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

                        </div>

                        {/* SUMMARY + START */}
                        <motion.aside
                            ref={summaryRef}
                            className={`mi-start-section mi-start-section--${summaryMode} mi-setup-card-anim`}
                            {...fadeUp(0.32)}
                        >
                            <div className="mi-start-card">
                                <div className="mi-start-card-head">
                                    <span className="mi-start-card-kicker">Current Setup</span>
                                    <h3 className="mi-start-card-title">Review Before You Start</h3>
                                </div>
                                <div className="mi-summary">
                                    {[
                                        { label: "Role", value: role, wide: true },
                                        { label: "Mode", value: activeMode?.title },
                                        { label: "Difficulty", value: difficulty },
                                        { label: "Questions", value: numQuestions },
                                    ].map(chip => (
                                        <div
                                            key={chip.label}
                                            className={`summary-chip ${chip.wide ? "summary-chip-wide" : ""}`}
                                        >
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
                            </div>
                        </motion.aside>
                    </div>

                </section>
            </div>
            <Footer />
        </>
    );
};

export default MockInterviewSetup;
