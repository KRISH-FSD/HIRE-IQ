import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
    RadarChart, Radar, PolarGrid, PolarAngleAxis,
    ResponsiveContainer, LineChart, Line, XAxis, YAxis,
    CartesianGrid, Tooltip, Legend, AreaChart, Area,
} from "recharts";
import {
    Trophy, CheckCircle2, Search, AlertTriangle,
    ClipboardCheck, Lightbulb, Mic, Smile, Target,
    Map, Zap, TrendingUp, CheckSquare, RefreshCw,
    History, ArrowLeft, ChevronDown, Activity,
    FileDown, Brain, Award, Star, GraduationCap,
    BarChart3, Users, Eye, Volume2, Sparkles,
    TrendingDown, Minus,
} from "lucide-react";
import { getReport, getHint, downloadPdf, pollSessionStatus } from "../../services/interviewApi";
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

const gradeConfig = {
    "A+": { color: "#22c55e", glow: "rgba(34,197,94,.35)",  label: "Outstanding" },
    "A":  { color: "#10b981", glow: "rgba(16,185,129,.35)", label: "Excellent" },
    "B+": { color: "#3b82f6", glow: "rgba(59,130,246,.35)", label: "Strong" },
    "B":  { color: "#6366f1", glow: "rgba(99,102,241,.35)", label: "Good" },
    "C":  { color: "#f59e0b", glow: "rgba(245,158,11,.35)", label: "Needs Work" },
    "D":  { color: "#ef4444", glow: "rgba(239,68,68,.35)",  label: "Poor" },
};

const verdict = (s) => {
    if (s >= 80) return { label: "Excellent",    icon: <Trophy size={13} />,       color: "#22c55e", boxShadow: "0 4px 18px rgba(34,197,94,.35)" };
    if (s >= 65) return { label: "Good",         icon: <CheckCircle2 size={13} />, color: "#3b82f6", boxShadow: "0 4px 18px rgba(59,130,246,.35)" };
    if (s >= 45) return { label: "Needs Work",   icon: <Search size={13} />,       color: "#f59e0b", boxShadow: "0 4px 18px rgba(245,158,11,.35)" };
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
    const CIRC = 2 * Math.PI * 80;
    const offset = CIRC * (1 - clamp(score) / 100);

    useEffect(() => {
        if (!active || !ringRef.current) return;
        gsap.to(ringRef.current, { strokeDashoffset: offset, duration: 2, ease: "power3.inOut", delay: 0.3 });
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
                    ref={ringRef} cx="85" cy="85" r="80"
                    className="ring-fill" stroke="url(#rg)" filter="url(#rglow)"
                    style={{ strokeDashoffset: CIRC }}
                />
            </svg>
            <div className="score-center">
                <span className="score-num grad">{Math.round(score)}</span>
                <span className="score-label-text">Overall</span>
            </div>
        </div>
    );
};

/** Animated bar */
const AnimBar = ({ pct, color, height = 5, delay = 0 }) => {
    const ref = useRef(null);
    useEffect(() => {
        if (!ref.current) return;
        const trigger = ScrollTrigger.create({
            trigger: ref.current, start: "top 95%",
            onEnter: () => gsap.to(ref.current, { width: `${clamp(pct)}%`, duration: 1.4, delay, ease: "power3.out" }),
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
        <div className="stat-top"><span>{label}</span><span>{Math.round(clamp(pct))}%</span></div>
        <div className="bar-track"><AnimBar pct={pct} color={color} height={5} /></div>
    </div>
);

/** Toast */
const Toast = ({ msg, show }) => (
    <div className={`rp-toast ${show ? "show" : ""}`}>
        <span style={{ fontSize: 16 }}>✓</span><span>{msg}</span>
    </div>
);

/* ═══════════════════════════════════
   RADAR CHART (5-Pillar Visualization)
═══════════════════════════════════ */
const PillarRadar = ({ pillars }) => {
    const data = [
        { axis: "Content",     value: pillars?.content_quality    || 0 },
        { axis: "Comms",       value: pillars?.communication      || 0 },
        { axis: "Presence",    value: pillars?.presence           || 0 },
        { axis: "Consistency", value: pillars?.consistency        || 0 },
        { axis: "Growth",      value: pillars?.improvement_trend  || 0 },
    ];

    const CustomTick = ({ x, y, payload }) => (
        <text x={x} y={y} textAnchor="middle" dominantBaseline="central"
            style={{ fontSize: 11, fontWeight: 700, fill: "rgba(148,163,184,0.9)", fontFamily: "\"Plus Jakarta Sans\", sans-serif" }}>
            {payload.value}
        </text>
    );

    return (
        <ResponsiveContainer width="100%" height={280}>
            <RadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
                <PolarGrid stroke="rgba(148,163,184,0.12)" />
                <PolarAngleAxis dataKey="axis" tick={<CustomTick />} />
                <Radar
                    name="Score" dataKey="value" stroke="#7c3aed"
                    fill="#7c3aed" fillOpacity={0.22}
                    strokeWidth={2.5} dot={{ r: 4, fill: "#a78bfa" }}
                />
                <Tooltip
                    contentStyle={{ background: "rgba(15,15,30,0.9)", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                    formatter={(v) => [`${Math.round(v)}%`, "Score"]}
                />
            </RadarChart>
        </ResponsiveContainer>
    );
};

/* ═══════════════════════════════════
   EMOTION TIMELINE CHART
═══════════════════════════════════ */
const EmotionTimeline = ({ questions }) => {
    const data = questions
        .filter(q => q.facial?.confidence_score !== undefined)
        .map((q, i) => ({
            name: `Q${q.order || i + 1}`,
            Confidence:  Math.round(q.facial?.confidence_score  || 0),
            "Eye Contact": Math.round(q.facial?.eye_contact_score || 0),
            Posture:     Math.round(q.facial?.posture_score      || 0),
        }));

    if (!data.length) return (
        <div className="no-data-msg">
            <Activity size={24} style={{ opacity: 0.3 }} />
            <span>No facial analysis data for this session</span>
        </div>
    );

    return (
        <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                    <linearGradient id="gConf" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gEye" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#22c55e" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "rgba(148,163,184,0.7)" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "rgba(148,163,184,0.6)" }} />
                <Tooltip
                    contentStyle={{ background: "rgba(15,15,30,0.9)", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                    formatter={(v) => [`${v}%`]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="Confidence"   stroke="#7c3aed" fill="url(#gConf)" strokeWidth={2} dot={{ r: 3 }} />
                <Area type="monotone" dataKey="Eye Contact"  stroke="#22c55e" fill="url(#gEye)"  strokeWidth={2} dot={{ r: 3 }} />
                <Area type="monotone" dataKey="Posture"      stroke="#38bdf8" fill="none"         strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
            </AreaChart>
        </ResponsiveContainer>
    );
};

/* ═══════════════════════════════════
   ANSWER SCORE TREND LINE
═══════════════════════════════════ */
const ScoreTrend = ({ questions }) => {
    const data = questions.map((q, i) => ({
        name: `Q${q.order || i + 1}`,
        Score: Math.round(q.answer?.overall_score || 0),
    }));

    if (!data.length) return null;

    const avg = Math.round(data.reduce((s, d) => s + d.Score, 0) / data.length);

    return (
        <ResponsiveContainer width="100%" height={160}>
            <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "rgba(148,163,184,0.7)" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "rgba(148,163,184,0.6)" }} />
                <Tooltip
                    contentStyle={{ background: "rgba(15,15,30,0.9)", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                    formatter={(v) => [`${v}%`, "Answer Score"]}
                />
                {/* Average reference line label */}
                <text x="50%" y={15} textAnchor="middle" fill="rgba(148,163,184,0.4)" fontSize={10}>Avg: {avg}%</text>
                <Line type="monotone" dataKey="Score" stroke="#a78bfa" strokeWidth={2.5}
                    dot={{ r: 4, fill: "#7c3aed", strokeWidth: 2, stroke: "#a78bfa" }}
                    activeDot={{ r: 6 }}
                />
            </LineChart>
        </ResponsiveContainer>
    );
};

/* ═══════════════════════════════════
   LETTER GRADE BADGE
═══════════════════════════════════ */
const GradeBadge = ({ grade, animated }) => {
    const cfg = gradeConfig[grade] || gradeConfig["C"];
    return (
        <motion.div
            className="grade-badge"
            initial={{ scale: 0, rotate: -20 }}
            animate={animated ? { scale: 1, rotate: 0 } : {}}
            transition={{ type: "spring", stiffness: 220, damping: 16, delay: 0.6 }}
            style={{
                background: `radial-gradient(circle at 40% 40%, ${cfg.color}22, transparent 70%)`,
                border: `2px solid ${cfg.color}55`,
                boxShadow: `0 8px 32px ${cfg.glow}`,
            }}
        >
            <span className="grade-letter" style={{ color: cfg.color }}>{grade}</span>
            <span className="grade-label">{cfg.label}</span>
        </motion.div>
    );
};

/* ═══════════════════════════════════
   PEER BENCHMARK WIDGET
═══════════════════════════════════ */
const BENCHMARKS = {
    "Software Engineer":       { easy: 62, medium: 71, hard: 58 },
    "Data Scientist":          { easy: 65, medium: 68, hard: 55 },
    "Frontend Developer":      { easy: 68, medium: 72, hard: 60 },
    "Backend Developer":       { easy: 64, medium: 70, hard: 57 },
    "Product Manager":         { easy: 70, medium: 74, hard: 62 },
    "Machine Learning Engineer": { easy: 60, medium: 66, hard: 53 },
    "default":                 { easy: 64, medium: 69, hard: 56 },
};

const PeerBenchmark = ({ score, role, difficulty }) => {
    const bench = BENCHMARKS[role] || BENCHMARKS["default"];
    const diffKey = (difficulty || "medium").toLowerCase();
    const avg = bench[diffKey] || bench.medium;
    const top10 = avg + 16;
    const delta = Math.round(score - avg);
    const percentile = Math.max(1, Math.min(99, Math.round(50 + delta * 2)));

    const DeltaIcon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
    const deltaColor = delta > 0 ? "#22c55e" : delta < 0 ? "#ef4444" : "#94a3b8";

    return (
        <div className="benchmark-card">
            <div className="benchmark-header">
                <div className="benchmark-icon"><Users size={16} /></div>
                <span className="benchmark-title">Peer Benchmark</span>
                <span className="benchmark-sub">{role} · {difficulty}</span>
            </div>

            <div className="benchmark-bars">
                {[
                    { label: "You", val: Math.round(score), color: "#7c3aed" },
                    { label: `Avg (${difficulty})`, val: avg, color: "#38bdf8" },
                    { label: "Top 10%", val: top10, color: "#22c55e" },
                ].map(b => (
                    <div key={b.label} className="bm-bar-row">
                        <div className="bm-bar-meta">
                            <span>{b.label}</span>
                            <strong style={{ color: b.color }}>{b.val}%</strong>
                        </div>
                        <div className="bm-bar-track">
                            <AnimBar pct={b.val} color={b.color} height={6} />
                        </div>
                    </div>
                ))}
            </div>

            <div className="benchmark-footer">
                <div className="percentile-badge" style={{ borderColor: `${deltaColor}44` }}>
                    <DeltaIcon size={14} color={deltaColor} />
                    <span style={{ color: deltaColor }}>{Math.abs(delta)}%</span>
                    <span className="percentile-text">{delta >= 0 ? "above" : "below"} avg</span>
                </div>
                <div className="percentile-rank">
                    <span className="rank-num" style={{ color: "#a78bfa" }}>~{percentile}<sup>th</sup></span>
                    <span className="rank-label">percentile</span>
                </div>
            </div>
        </div>
    );
};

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
    const [pollStatus, setPollStatus] = useState({ state: "processing", progress: 0 });
    const [openIdx, setOpenIdx] = useState(null);
    const [idealAnswers, setIdealAnswers] = useState({});
    const [loadingIdeal, setLoadingIdeal] = useState({});
    const [pdfLoading, setPdfLoading] = useState(false);
    const [toast, setToast] = useState({ show: false, msg: "" });
    const [animated, setAnimated] = useState(false);

    const contentRef = useRef(null);
    const heroRef = useRef(null);

    const showToast = useCallback((msg) => {
        setToast({ show: true, msg });
        setTimeout(() => setToast({ show: false, msg }), 3000);
    }, []);

    useEffect(() => {
        let isMounted = true;
        let timer;
        const fetchReport = async () => {
            if (!isMounted) return;
            try {
                const status = await pollSessionStatus(id);
                if (status.status !== "completed") {
                    setPollStatus({ state: "processing", progress: status.progress });
                    timer = setTimeout(fetchReport, 2000);
                    return;
                }
                
                setPollStatus({ state: "completed", progress: 100 });
                const data = await getReport(id);
                if (isMounted) setReport(data);
            } catch (err) {
                if (isMounted) setError("Failed to load report. Please try again.");
            }
            if (isMounted) setLoading(false);
        };
        fetchReport();
        return () => {
            isMounted = false;
            clearTimeout(timer);
        };
    }, [id]);

    useEffect(() => {
        if (!report) return;
        const ctx = gsap.context(() => {
            gsap.from(".gsap-stagger", { opacity: 0, y: 28, duration: 0.6, stagger: 0.1, ease: "power3.out", delay: 0.05, onComplete: () => setAnimated(true) });
            gsap.utils.toArray(".gsap-scroll").forEach((el) => {
                gsap.from(el, { opacity: 0, y: 22, duration: 0.5, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", toggleActions: "play none none none" } });
            });
            gsap.from(".snap", { opacity: 0, scale: 0.88, duration: 0.35, stagger: 0.07, ease: "back.out(1.8)", delay: 0.5 });
            gsap.from(".q-card", { opacity: 0, x: -16, duration: 0.4, stagger: 0.06, ease: "power2.out", scrollTrigger: { trigger: ".q-list", start: "top 88%" } });
            gsap.from(".road-sec", { opacity: 0, y: 20, duration: 0.4, stagger: 0.1, ease: "power2.out", scrollTrigger: { trigger: ".road-grid", start: "top 88%" } });
        }, contentRef);
        return () => ctx.revert();
    }, [report]);

    const onHeroMove = useCallback((e) => {
        if (!heroRef.current) return;
        const r = heroRef.current.getBoundingClientRect();
        gsap.to(heroRef.current, { rotateX: -((e.clientY - (r.top + r.height / 2)) / r.height) * 5, rotateY: ((e.clientX - (r.left + r.width / 2)) / r.width) * 5, duration: 0.5, ease: "power2.out", transformPerspective: 1100 });
    }, []);
    const onHeroLeave = useCallback(() => {
        gsap.to(heroRef.current, { rotateX: 0, rotateY: 0, duration: 0.6, ease: "power2.out" });
    }, []);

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

    const toggleQ = (i) => setOpenIdx((prev) => (prev === i ? null : i));

    /* ══ LOADING ══ */
    if (loading || pollStatus.state === "processing") return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <div className="rp-spinner" style={pollStatus.state === "processing" ? {borderLeftColor: "#a78bfa"} : {}} />
                    <h2>{pollStatus.state === "processing" ? "Generating Final Report..." : "Loading Report…"}</h2>
                    <p>{pollStatus.state === "processing" 
                         ? "Background AI model is running deep semantic analysis of your answers." 
                         : "Analyzing your performance"}
                    </p>
                    {pollStatus.state === "processing" && (
                        <div style={{ marginTop: '20px', width: '300px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${pollStatus.progress}%`, height: '6px', background: '#8b5cf6', transition: 'width 0.5s ease' }} />
                        </div>
                    )}
                </div>
            </div>
        </>
    );

    /* ══ ERROR ══ */
    if (error || !report) return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <AlertTriangle size={48} color="#ef4444" />
                    <h2>{error || "Report not found"}</h2>
                    <button className="rp-btn primary" onClick={() => navigate("/interview")}><ArrowLeft size={15} /> Back to Setup</button>
                </div>
            </div>
        </>
    );

    /* ══ DERIVE DATA ══ */
    const { session, questions } = report;
    const totalScore   = session.total_score   || 0;
    const letterGrade  = session.letter_grade  || "N/A";
    const pillars      = session.pillars       || {};
    const verd         = verdict(totalScore);
    const roadmap      = session.improvement_roadmap || {};

    const contentRel   = avgScore(questions, (q) => q.answer?.relevance_score);
    const techDepth    = avgScore(questions, (q) => q.answer?.depth_score);
    const commScore    = avgScore(questions, (q) => q.answer?.communication_score);
    const strongCount  = questions.filter((q) => (q.answer?.overall_score || 0) >= 80).length;
    const avgFillers   = Math.round(questions.reduce((a, q) => a + (q.voice?.filler_word_count || 0), 0) / (questions.length || 1));
    const hasPillars   = Object.keys(pillars).length > 0;

    /* ══ RENDER ══ */
    return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`} ref={contentRef}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                {/* ── Sticky Nav ── */}
                <nav className="rp-nav">
                    <span className="rp-nav-brand">⚡ HireIQ</span>
                    <div className="rp-nav-actions">
                        <button className="rp-nav-btn" onClick={() => navigate("/interview/history")}><History size={13} /> History</button>
                        <button className="rp-nav-btn primary" onClick={handlePdf} disabled={pdfLoading}><FileDown size={13} /> {pdfLoading ? "Generating…" : "Export PDF"}</button>
                    </div>
                </nav>

                <div className="rp-inner">

                    {/* ── Page Header ── */}
                    <header className="rp-header gsap-stagger">
                        <div className="rp-breadcrumb">
                            <span>Dashboard</span><span className="sep">/</span>
                            <span>Interview</span><span className="sep">/</span>
                            <span className="current">Report #{String(id).slice(-4).toUpperCase()}</span>
                        </div>
                        <div className="rp-badges">
                            <span className="badge badge-purple"><span style={{ width: 7, height: 7, borderRadius: "50%", background: "#a78bfa", display: "inline-block" }} /> Interview Report</span>
                            <span className="badge badge-blue">{session.job_role}</span>
                            <span className="badge badge-live">● Session Analyzed</span>
                        </div>
                        <h1 className="rp-title">Performance <span className="grad">Insights</span></h1>
                        <p className="rp-subtitle">
                            AI-powered breakdown · {session.created_at ? new Date(session.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—"}
                        </p>
                    </header>

                    <div className="rp-gap" />

                    {/* ── Score Strip ── */}
                    <div className="score-strip gsap-stagger">
                        {[
                            { label: "Overall Score",  val: `${Math.round(totalScore)}%`,  color: "#7c3aed" },
                            { label: "Letter Grade",   val: letterGrade,                    color: (gradeConfig[letterGrade] || {}).color || "#7c3aed" },
                            { label: "Questions",      val: questions.length,               color: "#38bdf8" },
                            { label: "Strong Answers", val: strongCount,                    color: "#10b981" },
                            { label: "Avg Fillers",    val: avgFillers,                     color: "#f59e0b" },
                        ].map(({ label, val, color }) => (
                            <div className="ss-item" key={label}>
                                <div className="ss-val" style={{ color }}>{val}</div>
                                <div className="ss-label">{label}</div>
                            </div>
                        ))}
                    </div>

                    {/* ── HERO ── */}
                    <div className="rp-card gsap-stagger" ref={heroRef} onMouseMove={onHeroMove} onMouseLeave={onHeroLeave}
                        style={{ transformStyle: "preserve-3d", marginBottom: 20 }}>
                        <div className="hero-layout">
                            {/* Ring + Grade */}
                            <div className="ring-suite">
                                <ScoreRing score={totalScore} color={verd.color} active={animated} />
                                <span className="verdict-pill" style={{ backgroundColor: verd.color, boxShadow: verd.boxShadow }}>
                                    {verd.icon}&nbsp;{verd.label}
                                </span>
                                {/* Phase 4 — Letter Grade Badge */}
                                <GradeBadge grade={letterGrade} animated={animated} />
                            </div>

                            {/* Right */}
                            <div className="hero-right">
                                <div>
                                    <div className="hire-title">HIRE <span style={{ color: verd.color }}>READY</span></div>
                                    <div className="hire-sub">
                                        Detailed evaluation for the <strong>{session.job_role}</strong> position · <strong>{session.difficulty}</strong> difficulty.
                                    </div>
                                </div>

                                <div className="snap-grid">
                                    <div className="snap"><div className="snap-label">Role</div><div className="snap-val">{session.job_role}</div></div>
                                    <div className="snap"><div className="snap-label">Difficulty</div><div className="snap-val" style={{ color: "#f59e0b" }}>{session.difficulty}</div></div>
                                    <div className="snap"><div className="snap-label">Grade</div><div className="snap-val" style={{ color: (gradeConfig[letterGrade] || {}).color }}>{letterGrade}</div></div>
                                    <div className="snap"><div className="snap-label">Date</div><div className="snap-val">{session.created_at ? new Date(session.created_at).toLocaleDateString() : "N/A"}</div></div>
                                </div>

                                <div className="stat-bars">
                                    <StatBar label="Content Quality"  pct={pillars.content_quality   || totalScore * 0.9}   color="#38bdf8" />
                                    <StatBar label="Communication"    pct={pillars.communication      || commScore}          color="#a78bfa" />
                                    <StatBar label="Presence"         pct={pillars.presence           || totalScore * 0.85}  color="#34d399" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ══════════════════════════════════
                        PHASE 4: RADAR + TIMELINE GRID
                    ══════════════════════════════════ */}
                    <div className="rp-analytics-grid gsap-scroll">

                        {/* ── Radar Chart ── */}
                        <div className="rp-card rp-analytics-card">
                            <div className="sec-head">
                                <div className="sec-icon si-purple"><BarChart3 size={15} /></div>
                                5-Pillar Radar
                                <span className="sec-head-right">Performance profile</span>
                            </div>
                            {hasPillars ? (
                                <>
                                    <PillarRadar pillars={pillars} />
                                    <div className="pillar-legend">
                                        {[
                                            { key: "content_quality",   label: "Content",     color: "#7c3aed" },
                                            { key: "communication",     label: "Comms",       color: "#38bdf8" },
                                            { key: "presence",          label: "Presence",    color: "#22c55e" },
                                            { key: "consistency",       label: "Consistency", color: "#f59e0b" },
                                            { key: "improvement_trend", label: "Growth",      color: "#f43f5e" },
                                        ].map(p => (
                                            <div key={p.key} className="pillar-chip">
                                                <span className="pillar-dot" style={{ background: p.color }} />
                                                <span className="pillar-chip-label">{p.label}</span>
                                                <strong style={{ color: p.color }}>{Math.round(pillars[p.key] || 0)}%</strong>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="no-data-msg">
                                    <BarChart3 size={24} style={{ opacity: 0.3 }} />
                                    <span>Complete more questions to see your performance profile</span>
                                </div>
                            )}
                        </div>

                        {/* ── Peer Benchmark ── */}
                        <div className="rp-card rp-analytics-card">
                            <div className="sec-head">
                                <div className="sec-icon si-blue"><Users size={15} /></div>
                                Peer Benchmark
                            </div>
                            <PeerBenchmark score={totalScore} role={session.job_role} difficulty={session.difficulty} />

                            {/* Answer Score Trend */}
                            <div className="sec-head" style={{ marginTop: 24 }}>
                                <div className="sec-icon si-amber"><TrendingUp size={15} /></div>
                                Answer Score Trend
                            </div>
                            <ScoreTrend questions={questions} />
                        </div>
                    </div>

                    {/* ── Emotion Timeline ── */}
                    <div className="rp-card gsap-scroll" style={{ marginBottom: 20 }}>
                        <div className="sec-head">
                            <div className="sec-icon si-green"><Eye size={15} /></div>
                            Facial Presence Timeline
                            <span className="sec-head-right">Across all {questions.length} questions</span>
                        </div>
                        <EmotionTimeline questions={questions} />
                        <div className="emotion-legend">
                            {[
                                { color: "#7c3aed", label: "Confidence" },
                                { color: "#22c55e", label: "Eye Contact" },
                                { color: "#38bdf8", label: "Posture", dashed: true },
                            ].map(e => (
                                <div key={e.label} className="pillar-chip">
                                    <span className="pillar-dot" style={{ background: e.color, ...(e.dashed ? { border: `1.5px dashed ${e.color}`, background: "transparent" } : {}) }} />
                                    <span className="pillar-chip-label">{e.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ── Competency Overview ── */}
                    <div className="rp-card gsap-scroll" style={{ marginBottom: 20 }}>
                        <div className="sec-head">
                            <div className="sec-icon si-blue"><Zap size={15} /></div>
                            Competency Overview
                        </div>
                        <div className="ana-grid">
                            <AnaCard label="Content Relevance" value={contentRel} color="#38bdf8" topColor="#38bdf8" sub="How well answers matched the question" />
                            <AnaCard label="Technical Depth"   value={techDepth}  color="#a78bfa" topColor="#a78bfa" sub="Depth of technical knowledge shown" />
                            <AnaCard label="Communication"     value={commScore}  color="#34d399" topColor="#34d399" sub="Clarity, tone, and articulation" />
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
                                const qGrade = q.answer ? (() => {
                                    if (qScore >= 90) return "A+";
                                    if (qScore >= 80) return "A";
                                    if (qScore >= 70) return "B+";
                                    if (qScore >= 65) return "B";
                                    if (qScore >= 50) return "C";
                                    return "D";
                                })() : "—";
                                const isOpen = openIdx === idx;

                                return (
                                    <div key={q.question_id} className="q-card">
                                        <div className="q-accent-bar" style={{ background: qColor }} />

                                        <div className="q-header" onClick={() => toggleQ(idx)}>
                                            <div className="q-left">
                                                <span className="q-num">{String(q.order).padStart(2, "0")}</span>
                                                <h4 className="q-text">{q.question_text}</h4>
                                            </div>
                                            <div className="q-right">
                                                <span className="q-grade" style={{ color: qColor, borderColor: `${qColor}40` }}>{qGrade}</span>
                                                <span className="q-score" style={{ color: qColor, borderColor: qColor }}>{Math.round(qScore)}%</span>
                                                <ChevronDown size={18} className={`q-arrow ${isOpen ? "open" : ""}`} />
                                            </div>
                                        </div>

                                        <div className={`q-body ${isOpen ? "open" : ""}`}>
                                            <div className="q-grid">
                                                {/* Left — Feedback */}
                                                <div className="q-main">
                                                    {/* Transcript */}
                                                    {q.voice?.transcript && (
                                                        <div className="fb-box transcript-box">
                                                            <div className="fb-title"><Mic size={13} color="#38bdf8" /> Your Answer Transcript</div>
                                                            <p className="fb-text transcript-text">
                                                                {q.voice.transcript.split(" ").map((word, wi) => {
                                                                    const fillers = ["um", "uh", "err", "ah", "like", "you know", "honestly", "basically", "actually"];
                                                                    const isFiller = fillers.includes(word.toLowerCase().replace(/[.,!?]/g, ""));
                                                                    return <span key={wi} className={isFiller ? "filler-word" : ""}>{word} </span>;
                                                                })}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* AI Feedback */}
                                                    <div className="fb-box">
                                                        <div className="fb-title"><Brain size={13} color="#a78bfa" /> AI Critical Feedback</div>
                                                        <p className="fb-text">{q.answer?.ai_feedback}</p>
                                                    </div>

                                                    {/* Tips */}
                                                    {q.answer?.improvement_tips?.length > 0 && (
                                                        <div className="fb-box">
                                                            <div className="fb-title"><Target size={13} color="#f59e0b" /> Key Adjustments</div>
                                                            <ul className="tips-list">
                                                                {q.answer.improvement_tips.map((tip, i) => (
                                                                    <li key={i}>{tip}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {/* Ideal Answer */}
                                                    <div className="fb-box">
                                                        <div className="fb-title"><Star size={13} color="#34d399" /> AI Ideal Answer Outline</div>
                                                        {!idealAnswers[q.question_id] ? (
                                                            <button className="ideal-btn" disabled={loadingIdeal[q.question_id]}
                                                                onClick={() => getIdeal(q.question_id, q.question_text, session.job_role, session.difficulty)}>
                                                                <Lightbulb size={12} />
                                                                {loadingIdeal[q.question_id] ? "Generating…" : "Generate Ideal Answer"}
                                                            </button>
                                                        ) : (
                                                            <div className="ideal-answer-reveal">{idealAnswers[q.question_id]}</div>
                                                        )}
                                                    </div>

                                                    {/* Video Replay */}
                                                    {videoUrls[idx] && (
                                                        <div className="fb-box">
                                                            <div className="fb-title"><Activity size={13} color="#38bdf8" /> Video Replay</div>
                                                            <video src={videoUrls[idx]} controls style={{ width: "100%", borderRadius: 12, marginTop: 10, border: "1px solid rgba(148,163,184,0.15)", background: "#000", maxHeight: 240 }} />
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Right — Metrics Sidebar */}
                                                <div className="q-sidebar">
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
                                                            <div className="met-row"><span>Clarity</span><strong>{q.voice?.clarity_score}/100</strong></div>
                                                        </div>
                                                    </div>

                                                    <div className="met-box">
                                                        <div className="met-title"><Smile size={12} /> Non-Verbal Cues</div>
                                                        <div className="met-rows">
                                                            <div className="met-row"><span>Emotion</span><strong style={{ textTransform: "capitalize" }}>{q.facial?.dominant_emotion}</strong></div>
                                                            <div className="met-row"><span>Confidence</span><strong style={{ color: qColor }}>{Math.round(q.facial?.confidence_score || 0)}%</strong></div>
                                                            <div className="met-row"><span>Eye Contact</span><strong>{Math.round(q.facial?.eye_contact_score || 0)}%</strong></div>
                                                            <div className="met-row"><span>Posture</span><strong>{Math.round(q.facial?.posture_score || 0)}%</strong></div>
                                                        </div>
                                                    </div>

                                                    <div className="met-box">
                                                        <div className="met-title"><Award size={12} /> Score Breakdown</div>
                                                        <div className="mini-bars">
                                                            {[
                                                                { label: "Relevance", val: q.answer?.relevance_score,    color: "#38bdf8" },
                                                                { label: "Depth",     val: q.answer?.depth_score,        color: "#a78bfa" },
                                                                { label: "Comms",     val: q.answer?.communication_score, color: "#34d399" },
                                                            ].map(({ label, val, color }) => (
                                                                <div className="mini-bar-row" key={label}>
                                                                    <div className="mini-bar-top">
                                                                        <span>{label}</span>
                                                                        <strong style={{ color }}>{Math.round(val || 0)}%</strong>
                                                                    </div>
                                                                    {isOpen && <AnimBar pct={val || 0} color={color} height={4} />}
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
                                {roadmap.letter_grade && (
                                    <span className="road-grade-badge" style={{ background: `${(gradeConfig[roadmap.letter_grade] || {}).color}22`, color: (gradeConfig[roadmap.letter_grade] || {}).color }}>
                                        {roadmap.letter_grade} · {roadmap.overall_verdict}
                                    </span>
                                )}
                            </div>
                            <div className="road-grid">
                                {roadmap.strengths?.length > 0 && (
                                    <div className="road-sec str">
                                        <div className="road-accent" style={{ background: "#10b981" }} />
                                        <div className="road-head str"><Zap size={14} /> Strengths</div>
                                        <ul className="road-list">{roadmap.strengths.map((s, i) => <li key={i}><span className="road-bullet">✓</span>{s}</li>)}</ul>
                                    </div>
                                )}
                                {roadmap.areas_to_improve?.length > 0 && (
                                    <div className="road-sec imp">
                                        <div className="road-accent" style={{ background: "#f59e0b" }} />
                                        <div className="road-head imp"><TrendingUp size={14} /> Areas to Improve</div>
                                        <ul className="road-list">{roadmap.areas_to_improve.map((a, i) => <li key={i}><span className="road-bullet">!</span>{a}</li>)}</ul>
                                    </div>
                                )}
                                {roadmap.action_items?.length > 0 && (
                                    <div className="road-sec act">
                                        <div className="road-accent" style={{ background: "#38bdf8" }} />
                                        <div className="road-head act"><CheckSquare size={14} /> Action Items</div>
                                        <ul className="road-list">{roadmap.action_items.map((a, i) => <li key={i}><span className="road-bullet">→</span>{a}</li>)}</ul>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── Student Tip ── */}
                    <div className="tip-banner gsap-scroll">
                        <div className="tip-banner-icon">🎓</div>
                        <div>
                            <div className="tip-banner-title">Student Tip of the Session</div>
                            <div className="tip-banner-body">
                                {commScore >= 80
                                    ? "Your communication score is in the top 20% of students with similar experience. Focus on technical depth to unlock a significantly higher overall match rate for senior roles."
                                    : totalScore >= 65
                                        ? "Great start! Record yourself answering mock questions and watch it back — you'll notice filler words and pacing patterns you can't catch in the moment."
                                        : "Every expert was once a beginner. Focus on one topic per day, practice answering out loud, and re-attempt this session in 2 weeks — you'll be surprised by the growth."
                                }
                            </div>
                        </div>
                    </div>

                    {/* ── Action Buttons ── */}
                    <div className="rp-actions gsap-scroll">
                        <button className="rp-btn primary" onClick={handlePdf} disabled={pdfLoading}><FileDown size={15} />{pdfLoading ? "Preparing PDF…" : "Download Report PDF"}</button>
                        <button className="rp-btn primary" onClick={() => { showToast("🔁 Starting new session…"); navigate("/interview"); }}><RefreshCw size={15} /> Try Again</button>
                        <button className="rp-btn secondary" onClick={() => navigate("/interview/history")}><History size={15} /> View History</button>
                        <button className="rp-btn ghost" onClick={() => navigate("/")}><ArrowLeft size={15} /> Dashboard</button>
                    </div>

                </div>

                <Toast msg={toast.msg} show={toast.show} />
            </div>
            <Footer />
        </>
    );
};

export default InterviewReport;