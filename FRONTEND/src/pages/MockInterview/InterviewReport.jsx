import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
    Trophy, CheckCircle2, Search, AlertTriangle,
    ClipboardCheck, Lightbulb, Mic, Smile, Target,
    Map, Zap, TrendingUp, CheckSquare, RefreshCw,
    History, ArrowLeft, ChevronDown, Activity,
    FileDown, Brain, Award, Star, GraduationCap,
} from "lucide-react";
import { getReport, getHint, downloadPdf } from "../../services/interviewApi";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewReport.css";

gsap.registerPlugin(ScrollTrigger);

/* ─────────────────────────────────────────
   Helpers
───────────────────────────────────────── */
const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const avgScore = (list, sel) => {
    if (!Array.isArray(list) || !list.length) return 0;
    return list.reduce((a, i) => a + (sel(i) || 0), 0) / list.length;
};

const scoreColor = (s) => {
    if (s >= 80) return "#22c55e";
    if (s >= 65) return "#3b82f6";
    if (s >= 45) return "#f59e0b";
    return "#ef4444";
};

const verdict = (s) => {
    if (s >= 80) return { label: "Excellent", icon: <Trophy size={13} />, color: "#22c55e", boxShadow: "0 4px 18px rgba(34,197,94,.35)" };
    if (s >= 65) return { label: "Good", icon: <CheckCircle2 size={13} />, color: "#3b82f6", boxShadow: "0 4px 18px rgba(59,130,246,.35)" };
    if (s >= 45) return { label: "Needs Work", icon: <Search size={13} />, color: "#f59e0b", boxShadow: "0 4px 18px rgba(245,158,11,.35)" };
    return { label: "Poor", icon: <AlertTriangle size={13} />, color: "#ef4444", boxShadow: "0 4px 18px rgba(239,68,68,.35)" };
};

/* Animated counter hook */
function useCounter(target, duration = 1800, active = false) {
    const [val, setVal] = useState(0);
    useEffect(() => {
        if (!active) return;
        let start = null;
        const step = (ts) => {
            if (!start) start = ts;
            const p = Math.min((ts - start) / duration, 1);
            const ease = 1 - Math.pow(1 - p, 4);
            setVal(Math.round(target * ease));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }, [target, duration, active]);
    return val;
}

/* ─────────────────────────────────────────
   Sub-components
───────────────────────────────────────── */

/** SVG Score Ring */
const ScoreRing = ({ score, color, active }) => {
    const ringRef = useRef(null);
    const CIRC = 2 * Math.PI * 80; // r=80
    const offset = CIRC * (1 - clamp(score) / 100);

    useEffect(() => {
        if (!active || !ringRef.current) return;
        gsap.to(ringRef.current, {
            strokeDashoffset: offset,
            duration: 2,
            ease: "power3.inOut",
            delay: 0.3,
        });
    }, [active, offset]);

    return (
        <div className="ring-outer">
            <svg viewBox="0 0 170 170" className="ring-svg">
                <defs>
                    <linearGradient id="rg" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#7c3aed" />
                        <stop offset="50%" stopColor="#a78bfa" />
                        <stop offset="100%" stopColor="#f43f5e" />
                    </linearGradient>
                    <filter id="rglow">
                        <feGaussianBlur stdDeviation="3" result="blur" />
                        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                    </filter>
                </defs>
                <circle cx="85" cy="85" r="80" className="ring-bg" />
                <circle
                    ref={ringRef}
                    cx="85" cy="85" r="80"
                    className="ring-fill"
                    stroke="url(#rg)"
                    filter="url(#rglow)"
                    style={{ strokeDashoffset: CIRC }}
                />
            </svg>
            <div className="score-center">
                <span className="score-num grad">{Math.round(score)}</span>
                <span className="score-label-text">Match Score</span>
            </div>
        </div>
    );
};

/** Animated bar fill (triggers once in view) */
const AnimBar = ({ pct, color, height = 5, delay = 0 }) => {
    const ref = useRef(null);
    useEffect(() => {
        if (!ref.current) return;
        const trigger = ScrollTrigger.create({
            trigger: ref.current,
            start: "top 95%",
            onEnter: () => {
                gsap.to(ref.current, {
                    width: `${clamp(pct)}%`,
                    duration: 1.4,
                    delay,
                    ease: "power3.out",
                });
            },
            once: true,
        });
        return () => trigger.kill();
    }, [pct, delay]);

    return (
        <div style={{ height, borderRadius: 999, background: "rgba(148,163,184,0.1)", overflow: "hidden" }}>
            <div ref={ref} style={{ height: "100%", width: 0, borderRadius: 999, background: color }} />
        </div>
    );
};

/** Analytics Card */
const AnaCard = ({ label, value, color, topColor, sub }) => (
    <div className="ana-card">
        <div className="ana-card-top-line" style={{ background: `linear-gradient(90deg,transparent,${topColor},transparent)` }} />
        <div className="ana-head">
            <span className="ana-label">{label}</span>
            <span className="ana-val" style={{ color }}>{Math.round(value)}%</span>
        </div>
        <AnimBar pct={value} color={color} />
        {sub && <div className="ana-sub">{sub}</div>}
    </div>
);

/** Stat bar row */
const StatBar = ({ label, pct, color }) => (
    <div className="stat-row">
        <div className="stat-top">
            <span>{label}</span>
            <span>{Math.round(clamp(pct))}%</span>
        </div>
        <div className="bar-track">
            <AnimBar pct={pct} color={color} height={5} />
        </div>
    </div>
);

/** Toast */
const Toast = ({ msg, show }) => (
    <div className={`rp-toast ${show ? "show" : ""}`}>
        <span style={{ fontSize: 16 }}>✓</span>
        <span>{msg}</span>
    </div>
);

/* ─────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────── */
const InterviewReport = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { isLightMode } = useTheme();
    const videoUrls = location.state?.videoUrls || [];

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [openIdx, setOpenIdx] = useState(null);
    const [idealAnswers, setIdealAnswers] = useState({});
    const [loadingIdeal, setLoadingIdeal] = useState({});
    const [pdfLoading, setPdfLoading] = useState(false);
    const [toast, setToast] = useState({ show: false, msg: "" });
    const [animated, setAnimated] = useState(false);

    const contentRef = useRef(null);
    const heroRef = useRef(null);

    /* ── Toast helper ── */
    const showToast = useCallback((msg) => {
        setToast({ show: true, msg });
        setTimeout(() => setToast({ show: false, msg }), 3000);
    }, []);

    /* ── Fetch ── */
    useEffect(() => {
        (async () => {
            try {
                const data = await getReport(id);
                setReport(data);
            } catch {
                setError("Failed to load report. Please try again.");
            }
            setLoading(false);
        })();
    }, [id]);

    /* ── GSAP orchestration ── */
    useEffect(() => {
        if (!report) return;
        const ctx = gsap.context(() => {
            /* Page-load stagger */
            gsap.from(".gsap-stagger", {
                opacity: 0,
                y: 28,
                duration: 0.6,
                stagger: 0.1,
                ease: "power3.out",
                delay: 0.05,
                onComplete: () => setAnimated(true),
            });

            /* Scroll-triggered reveals */
            gsap.utils.toArray(".gsap-scroll").forEach((el) => {
                gsap.from(el, {
                    opacity: 0,
                    y: 22,
                    duration: 0.5,
                    ease: "power3.out",
                    scrollTrigger: {
                        trigger: el,
                        start: "top 90%",
                        toggleActions: "play none none none",
                    },
                });
            });

            /* Snap items spring */
            gsap.from(".snap", {
                opacity: 0,
                scale: 0.88,
                duration: 0.35,
                stagger: 0.07,
                ease: "back.out(1.8)",
                delay: 0.5,
            });

            /* Q cards slide in */
            gsap.from(".q-card", {
                opacity: 0,
                x: -16,
                duration: 0.4,
                stagger: 0.06,
                ease: "power2.out",
                scrollTrigger: {
                    trigger: ".q-list",
                    start: "top 88%",
                },
            });

            /* Roadmap sections */
            gsap.from(".road-sec", {
                opacity: 0,
                y: 20,
                duration: 0.4,
                stagger: 0.1,
                ease: "power2.out",
                scrollTrigger: {
                    trigger: ".road-grid",
                    start: "top 88%",
                },
            });
        }, contentRef);

        return () => ctx.revert();
    }, [report]);

    /* ── 3D tilt on hero card ── */
    const onHeroMove = useCallback((e) => {
        if (!heroRef.current) return;
        const r = heroRef.current.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        gsap.to(heroRef.current, {
            rotateX: -dy * 5,
            rotateY: dx * 5,
            duration: 0.5,
            ease: "power2.out",
            transformPerspective: 1100,
        });
    }, []);

    const onHeroLeave = useCallback(() => {
        gsap.to(heroRef.current, { rotateX: 0, rotateY: 0, duration: 0.6, ease: "power2.out" });
    }, []);

    /* ── Ideal Answer ── */
    const getIdeal = async (qId, qText, role, diff) => {
        if (idealAnswers[qId] || loadingIdeal[qId]) return;
        setLoadingIdeal((p) => ({ ...p, [qId]: true }));
        try {
            const data = await getHint(id, qText, role, diff);
            setIdealAnswers((p) => ({ ...p, [qId]: data.hint }));
        } catch {
            setIdealAnswers((p) => ({ ...p, [qId]: "Failed to generate. Please try again." }));
        }
        setLoadingIdeal((p) => ({ ...p, [qId]: false }));
    };

    /* ── PDF Download ── */
    const handlePdf = async () => {
        setPdfLoading(true);
        try {
            const blob = await downloadPdf(id);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url; a.download = `hireiq_report_${id}.pdf`;
            document.body.appendChild(a); a.click(); a.remove();
            window.URL.revokeObjectURL(url);
            showToast("📄 PDF report downloaded!");
        } catch {
            showToast("⚠️ PDF download failed.");
        }
        setPdfLoading(false);
    };

    /* ── Toggle accordion ── */
    const toggleQ = (i) => {
        setOpenIdx((prev) => (prev === i ? null : i));
    };

    /* ══════════ LOADING ══════════ */
    if (loading) return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <div className="rp-spinner" />
                    <h2>Loading Report…</h2>
                    <p>Analyzing your performance</p>
                </div>
            </div>
        </>
    );

    /* ══════════ ERROR ══════════ */
    if (error || !report) return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <AlertTriangle size={48} color="#ef4444" />
                    <h2>{error || "Report not found"}</h2>
                    <button className="rp-btn primary" onClick={() => navigate("/interview")}>
                        <ArrowLeft size={15} /> Back to Setup
                    </button>
                </div>
            </div>
        </>
    );

    /* ══════════ DERIVE DATA ══════════ */
    const { session, questions } = report;
    const totalScore = session.total_score || 0;
    const verd = verdict(totalScore);
    const roadmap = session.improvement_roadmap || {};
    const contentRel = avgScore(questions, (q) => q.answer?.relevance_score);
    const techDepth = avgScore(questions, (q) => q.answer?.depth_score);
    const commScore = avgScore(questions, (q) => q.answer?.communication_score);
    const strongCount = questions.filter((q) => (q.answer?.overall_score || 0) >= 80).length;
    const avgFillers = Math.round(
        questions.reduce((a, q) => a + (q.voice?.filler_word_count || 0), 0) / (questions.length || 1)
    );

    /* ══════════ RENDER ══════════ */
    return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`} ref={contentRef}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                {/* ── Sticky Nav ── */}
                <nav className="rp-nav">
                    <span className="rp-nav-brand">⚡ HireIQ</span>
                    <div className="rp-nav-actions">
                        <button className="rp-nav-btn" onClick={() => navigate("/interview/history")}>
                            <History size={13} /> History
                        </button>
                        <button className="rp-nav-btn primary" onClick={handlePdf} disabled={pdfLoading}>
                            <FileDown size={13} /> {pdfLoading ? "Generating…" : "Export PDF"}
                        </button>
                    </div>
                </nav>

                <div className="rp-inner">

                    {/* ── Page Header ── */}
                    <header className="rp-header gsap-stagger">
                        <div className="rp-breadcrumb">
                            <span>Dashboard</span>
                            <span className="sep">/</span>
                            <span>Interview</span>
                            <span className="sep">/</span>
                            <span className="current">Report #INT-{id.slice(-4).toUpperCase()}</span>
                        </div>
                        <div className="rp-badges">
                            <span className="badge badge-purple">
                                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#a78bfa", display: "inline-block" }} />
                                Interview Report
                            </span>
                            <span className="badge badge-blue">{session.job_role}</span>
                            <span className="badge badge-live">● Session Analyzed</span>
                        </div>
                        <h1 className="rp-title">
                            Performance <span className="grad">Insights</span>
                        </h1>
                        <p className="rp-subtitle">
                            AI-powered breakdown · {session.created_at ? new Date(session.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—"}
                        </p>
                    </header>

                    <div className="rp-gap" />

                    {/* ── Score Strip ── */}
                    <div className="score-strip gsap-stagger">
                        {[
                            { label: "Overall Score", val: `${Math.round(totalScore)}%`, color: "#7c3aed" },
                            { label: "Questions", val: questions.length, color: "#38bdf8" },
                            { label: "Strong Answers", val: strongCount, color: "#10b981" },
                            { label: "Avg Fillers", val: avgFillers, color: "#f59e0b" },
                        ].map(({ label, val, color }) => (
                            <div className="ss-item" key={label}>
                                <div className="ss-val" style={{ color }}>{val}</div>
                                <div className="ss-label">{label}</div>
                            </div>
                        ))}
                    </div>

                    {/* ── HERO ── */}
                    <div
                        className="rp-card gsap-stagger"
                        ref={heroRef}
                        onMouseMove={onHeroMove}
                        onMouseLeave={onHeroLeave}
                        style={{ transformStyle: "preserve-3d", marginBottom: 20 }}
                    >
                        <div className="hero-layout">
                            {/* Ring */}
                            <div className="ring-suite">
                                <ScoreRing score={totalScore} color={verd.color} active={animated} />
                                <span
                                    className="verdict-pill"
                                    style={{ backgroundColor: verd.color, boxShadow: verd.boxShadow }}
                                >
                                    {verd.icon}&nbsp;{verd.label}
                                </span>
                            </div>

                            {/* Right */}
                            <div className="hero-right">
                                <div>
                                    <div className="hire-title">
                                        HIRE <span style={{ color: verd.color }}>READY</span>
                                    </div>
                                    <div className="hire-sub">
                                        Detailed evaluation for the <strong>{session.job_role}</strong> position ·{" "}
                                        <strong>{session.difficulty}</strong> difficulty.
                                    </div>
                                </div>

                                <div className="snap-grid">
                                    <div className="snap"><div className="snap-label">Role</div><div className="snap-val">{session.job_role}</div></div>
                                    <div className="snap"><div className="snap-label">Difficulty</div><div className="snap-val" style={{ color: "#f59e0b" }}>{session.difficulty}</div></div>
                                    <div className="snap"><div className="snap-label">Session</div><div className="snap-val" style={{ fontFamily: "var(--ff-mono)", fontSize: 12 }}>#INT-{id.slice(-4).toUpperCase()}</div></div>
                                    <div className="snap">
                                        <div className="snap-label">Date</div>
                                        <div className="snap-val">{session.created_at ? new Date(session.created_at).toLocaleDateString() : "N/A"}</div>
                                    </div>
                                </div>

                                <div className="stat-bars">
                                    <StatBar label="Accuracy" pct={totalScore * 0.9} color="#38bdf8" />
                                    <StatBar label="Professionalism" pct={totalScore * 0.85} color="#a78bfa" />
                                    <StatBar label="Communication" pct={commScore} color="#34d399" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Competency Overview ── */}
                    <div className="rp-card gsap-scroll" style={{ marginBottom: 20 }}>
                        <div className="sec-head">
                            <div className="sec-icon si-blue"><Zap size={15} /></div>
                            Competency Overview
                        </div>
                        <div className="ana-grid">
                            <AnaCard
                                label="Content Relevance" value={contentRel}
                                color="#38bdf8" topColor="#38bdf8"
                                sub="How well answers matched the question"
                            />
                            <AnaCard
                                label="Technical Depth" value={techDepth}
                                color="#a78bfa" topColor="#a78bfa"
                                sub="Depth of technical knowledge shown"
                            />
                            <AnaCard
                                label="Communication" value={commScore}
                                color="#34d399" topColor="#34d399"
                                sub="Clarity, tone, and articulation"
                            />
                        </div>
                    </div>

                    {/* ── Question Analysis ── */}
                    <div className="rp-card gsap-scroll" style={{ marginBottom: 20 }}>
                        <div className="sec-head">
                            <div className="sec-icon si-purple"><ClipboardCheck size={15} /></div>
                            Detailed Question Analysis
                            <span className="sec-head-right">Click to expand</span>
                        </div>

                        <div className="q-list">
                            {questions.map((q, idx) => {
                                const qScore = q.answer?.overall_score || 0;
                                const qColor = scoreColor(qScore);
                                const isOpen = openIdx === idx;

                                return (
                                    <div key={q.question_id} className="q-card">
                                        {/* Accent bar */}
                                        <div className="q-accent-bar" style={{ background: qColor }} />

                                        {/* Header */}
                                        <div className="q-header" onClick={() => toggleQ(idx)}>
                                            <div className="q-left">
                                                <span className="q-num">{String(q.order).padStart(2, "0")}</span>
                                                <h4 className="q-text">{q.question_text}</h4>
                                            </div>
                                            <div className="q-right">
                                                <span className="q-score" style={{ color: qColor, borderColor: qColor }}>
                                                    {Math.round(qScore)}%
                                                </span>
                                                <ChevronDown size={18} className={`q-arrow ${isOpen ? "open" : ""}`} />
                                            </div>
                                        </div>

                                        {/* Expanded */}
                                        <div className={`q-body ${isOpen ? "open" : ""}`}>
                                            <div className="q-grid">

                                                {/* Left — Feedback */}
                                                <div className="q-main">
                                                    {/* AI Feedback */}
                                                    <div className="fb-box">
                                                        <div className="fb-title">
                                                            <Brain size={13} color="#a78bfa" />
                                                            AI Critical Feedback
                                                        </div>
                                                        <p className="fb-text">{q.answer?.ai_feedback}</p>
                                                    </div>

                                                    {/* Tips */}
                                                    {q.answer?.improvement_tips?.length > 0 && (
                                                        <div className="fb-box">
                                                            <div className="fb-title">
                                                                <Target size={13} color="#f59e0b" />
                                                                Key Adjustments
                                                            </div>
                                                            <ul className="tips-list">
                                                                {q.answer.improvement_tips.map((tip, i) => (
                                                                    <li key={i}>{tip}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {/* Ideal Answer */}
                                                    <div className="fb-box">
                                                        <div className="fb-title">
                                                            <Star size={13} color="#34d399" />
                                                            AI Ideal Answer Outline
                                                        </div>
                                                        {!idealAnswers[q.question_id] ? (
                                                            <button
                                                                className="ideal-btn"
                                                                disabled={loadingIdeal[q.question_id]}
                                                                onClick={() => getIdeal(
                                                                    q.question_id, q.question_text,
                                                                    session.job_role, session.difficulty
                                                                )}
                                                            >
                                                                <Lightbulb size={12} />
                                                                {loadingIdeal[q.question_id] ? "Generating…" : "Generate Ideal Answer"}
                                                            </button>
                                                        ) : (
                                                            <div className="ideal-answer-reveal">
                                                                {idealAnswers[q.question_id]}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Video Replay */}
                                                    {videoUrls[idx] && (
                                                        <div className="fb-box">
                                                            <div className="fb-title">
                                                                <Activity size={13} color="#38bdf8" />
                                                                Video Replay
                                                            </div>
                                                            <video
                                                                src={videoUrls[idx]}
                                                                controls
                                                                style={{
                                                                    width: "100%", borderRadius: 12, marginTop: 10,
                                                                    border: "1px solid rgba(148,163,184,0.15)",
                                                                    background: "#000", maxHeight: 240,
                                                                }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Right — Metrics Sidebar */}
                                                <div className="q-sidebar">
                                                    {/* Voice */}
                                                    <div className="met-box">
                                                        <div className="met-title"><Mic size={12} /> Voice Performance</div>
                                                        <div className="met-rows">
                                                            <div className="met-row"><span>Pace</span><strong>{q.voice?.pace_wpm} wpm</strong></div>
                                                            <div className="met-row">
                                                                <span>Filler Words</span>
                                                                <strong style={{ color: (q.voice?.filler_word_count || 0) > 5 ? "#f59e0b" : "#34d399" }}>
                                                                    {q.voice?.filler_word_count}
                                                                </strong>
                                                            </div>
                                                            <div className="met-row"><span>Clarity</span><strong>{q.voice?.clarity_score}/10</strong></div>
                                                        </div>
                                                    </div>

                                                    {/* Non-verbal */}
                                                    <div className="met-box">
                                                        <div className="met-title"><Smile size={12} /> Non-Verbal Cues</div>
                                                        <div className="met-rows">
                                                            <div className="met-row">
                                                                <span>Emotion</span>
                                                                <strong style={{ textTransform: "capitalize" }}>{q.facial?.dominant_emotion}</strong>
                                                            </div>
                                                            <div className="met-row">
                                                                <span>Confidence</span>
                                                                <strong style={{ color: qColor }}>{Math.round(q.facial?.confidence_score || 0)}%</strong>
                                                            </div>
                                                            <div className="met-row">
                                                                <span>Eye Contact</span>
                                                                <strong>{Math.round(q.facial?.eye_contact_score || 0)}%</strong>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Score Breakdown */}
                                                    <div className="met-box">
                                                        <div className="met-title"><Award size={12} /> Score Breakdown</div>
                                                        <div className="mini-bars">
                                                            {[
                                                                { label: "Relevance", val: q.answer?.relevance_score, color: "#38bdf8" },
                                                                { label: "Depth", val: q.answer?.depth_score, color: "#a78bfa" },
                                                                { label: "Comms", val: q.answer?.communication_score, color: "#34d399" },
                                                            ].map(({ label, val, color }) => (
                                                                <div className="mini-bar-row" key={label}>
                                                                    <div className="mini-bar-top">
                                                                        <span>{label}</span>
                                                                        <strong style={{ color }}>{Math.round(val || 0)}%</strong>
                                                                    </div>
                                                                    {isOpen && (
                                                                        <AnimBar pct={val || 0} color={color} height={4} />
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Improvement Roadmap ── */}
                    {(roadmap.strengths?.length || roadmap.areas_to_improve?.length || roadmap.action_items?.length) && (
                        <div className="rp-card gsap-scroll" style={{ marginBottom: 20 }}>
                            <div className="sec-head">
                                <div className="sec-icon si-amber"><Map size={15} /></div>
                                Improvement Roadmap
                            </div>
                            <div className="road-grid">
                                {roadmap.strengths?.length > 0 && (
                                    <div className="road-sec str">
                                        <div className="road-accent" style={{ background: "#10b981" }} />
                                        <div className="road-head str"><Zap size={14} /> Strengths</div>
                                        <ul className="road-list">
                                            {roadmap.strengths.map((s, i) => (
                                                <li key={i}><span className="road-bullet">✓</span>{s}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {roadmap.areas_to_improve?.length > 0 && (
                                    <div className="road-sec imp">
                                        <div className="road-accent" style={{ background: "#f59e0b" }} />
                                        <div className="road-head imp"><TrendingUp size={14} /> Areas to Improve</div>
                                        <ul className="road-list">
                                            {roadmap.areas_to_improve.map((a, i) => (
                                                <li key={i}><span className="road-bullet">!</span>{a}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {roadmap.action_items?.length > 0 && (
                                    <div className="road-sec act">
                                        <div className="road-accent" style={{ background: "#38bdf8" }} />
                                        <div className="road-head act"><CheckSquare size={14} /> Action Items</div>
                                        <ul className="road-list">
                                            {roadmap.action_items.map((a, i) => (
                                                <li key={i}><span className="road-bullet">→</span>{a}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── Student Tip Banner ── */}
                    <div className="tip-banner gsap-scroll">
                        <div className="tip-banner-icon">🎓</div>
                        <div>
                            <div className="tip-banner-title">Student Tip of the Session</div>
                            <div className="tip-banner-body">
                                {commScore >= 80
                                    ? `Your communication score is in the top 20% of students with similar experience. Focus on technical depth to unlock a significantly higher overall match rate for senior roles.`
                                    : totalScore >= 65
                                        ? `Great start! Record yourself answering mock questions and watch it back — you'll notice filler words and pacing patterns you can't catch in the moment.`
                                        : `Every expert was once a beginner. Focus on one topic per day, practice answering out loud, and re-attempt this session in 2 weeks — you'll be surprised by the growth.`
                                }
                            </div>
                        </div>
                    </div>

                    {/* ── Action Buttons ── */}
                    <div className="rp-actions gsap-scroll">
                        <button className="rp-btn primary" onClick={handlePdf} disabled={pdfLoading}>
                            <FileDown size={15} />
                            {pdfLoading ? "Preparing PDF…" : "Download Report PDF"}
                        </button>
                        <button className="rp-btn primary" onClick={() => { showToast("🔁 Starting new session…"); navigate("/interview"); }}>
                            <RefreshCw size={15} /> Try Again
                        </button>
                        <button className="rp-btn secondary" onClick={() => navigate("/interview/history")}>
                            <History size={15} /> View History
                        </button>
                        <button className="rp-btn ghost" onClick={() => navigate("/")}>
                            <ArrowLeft size={15} /> Dashboard
                        </button>
                    </div>

                </div>{/* /rp-inner */}

                {/* ── Toast ── */}
                <Toast msg={toast.msg} show={toast.show} />

            </div>
            <Footer />
        </>
    );
};

export default InterviewReport;