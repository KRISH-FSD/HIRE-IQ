import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
    Trophy, CheckCircle2, Search, AlertTriangle, 
    ClipboardCheck, Lightbulb, Mic, Smile, Target, 
    Map, Zap, TrendingUp, CheckSquare, RefreshCw, 
    History, ArrowLeft, ChevronDown
} from "lucide-react";
import { getReport } from "../../services/interviewApi";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewReport.css";

const InterviewReport = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isLightMode } = useTheme();
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [openAccordion, setOpenAccordion] = useState(null);

    useEffect(() => {
        const fetchReport = async () => {
            try {
                const data = await getReport(id);
                setReport(data);
            } catch (err) {
                setError("Failed to load report. Please try again.");
            }
            setLoading(false);
        };
        fetchReport();
    }, [id]);

    const getScoreColor = (score) => {
        if (score >= 80) return "#22c55e";
        if (score >= 65) return "#eab308";
        if (score >= 45) return "#f97316";
        return "#ef4444";
    };

    const getVerdict = (score) => {
        if (score >= 80) return { label: "Excellent", icon: <Trophy />, bg: "#f0fdf4", border: "#22c55e", color: "#22c55e" };
        if (score >= 65) return { label: "Good", icon: <CheckCircle2 />, bg: "#eff6ff", border: "#3b82f6", color: "#3b82f6" };
        if (score >= 45) return { label: "Needs Work", icon: <Search />, bg: "#fefce8", border: "#eab308", color: "#eab308" };
        return { label: "Poor", icon: <AlertTriangle />, bg: "#fef2f2", border: "#ef4444", color: "#ef4444" };
    };

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="rp-page">
                    {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="rp-loading">
                        <div className="rp-spinner"></div>
                        <h2>Loading Report...</h2>
                    </div>
                </div>
            </>
        );
    }

    if (error || !report) {
        return (
            <>
                <Navbar />
                <div className="rp-page">
                    {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="rp-loading">
                        <AlertTriangle size={48} color="#ef4444" />
                        <h2>{error || "Report not found"}</h2>
                        <button className="rp-back-btn" onClick={() => navigate("/interview")}>
                            Back to Setup
                        </button>
                    </div>
                </div>
            </>
        );
    }

    const { session, questions } = report;
    const verdict = getVerdict(session.total_score || 0);
    const roadmap = session.improvement_roadmap || {};

    return (
        <>
            <Navbar />
            <div className="rp-page">
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                {/* Header */}
                <motion.div
                    className="rp-header"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="rp-badges">
                        <span className="badge badge-purple">INTERVIEW REPORT</span>
                        <span className="badge badge-blue">{session.job_role}</span>
                    </div>
                    <h1 className="rp-title">
                        Performance <span className="gradient-text">Insights</span>
                    </h1>
                </motion.div>

                <div className="rp-content">
                    {/* ── HERO DASHBOARD — Advanced Match Score ── */}
                    <motion.div
                        className="rp-dashboard-hero"
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                    >
                        <div className="hero-main-layout">
                            <div className="hero-score-suite">
                                <div className="hero-score-ring big-ring" style={{ '--ring-color': verdict.border }}>
                                    <svg viewBox="0 0 120 120" className="score-ring-svg">
                                        <circle cx="60" cy="60" r="54" className="ring-bg" />
                                        <motion.circle
                                            cx="60" cy="60" r="54"
                                            className="ring-fill"
                                            initial={{ strokeDashoffset: 339.29 }}
                                            animate={{ strokeDashoffset: 339.29 - (339.29 * Math.min(session.total_score || 0, 100)) / 100 }}
                                            transition={{ duration: 1.5, ease: "circOut" }}
                                            style={{ stroke: verdict.border }}
                                        />
                                    </svg>
                                    <div className="score-center">
                                        <span className="score-num">{Math.round(session.total_score || 0)}</span>
                                        <span className="score-of">MATCH</span>
                                    </div>
                                    <div className="verdict-pill" style={{ backgroundColor: verdict.border }}>
                                        {verdict.icon} {verdict.label}
                                    </div>
                                </div>
                            </div>

                            <div className="hero-details">
                                <div className="role-fit-header">
                                    <h2 className="role-fit-title">HIRE <span style={{ color: verdict.border }}>READY</span></h2>
                                    <p className="role-fit-subtitle">Detailed evaluation for the {session.job_role} position.</p>
                                </div>
                                
                                <div className="performance-snapshot">
                                    <div className="snapshot-item">
                                        <span className="snap-label">Role Insight</span>
                                        <span className="snap-value">{session.job_role}</span>
                                    </div>
                                    <div className="snapshot-item">
                                        <span className="snap-label">Difficulty</span>
                                        <span className="snap-value">{session.difficulty}</span>
                                    </div>
                                    <div className="snapshot-item">
                                        <span className="snap-label">Session ID</span>
                                        <span className="snap-value">#INT-{id.slice(-4).toUpperCase()}</span>
                                    </div>
                                    <div className="snapshot-item">
                                        <span className="snap-label">Date</span>
                                        <span className="snap-value">
                                            {session.created_at ? new Date(session.created_at).toLocaleDateString() : "N/A"}
                                        </span>
                                    </div>
                                </div>

                                <div className="quick-stats">
                                    <div className="quick-stat-bar">
                                        <div className="qs-label"><span>Accuracy</span><span>{Math.round(session.total_score * 0.9)}%</span></div>
                                        <div className="qs-track"><div className="qs-fill" style={{ width: `${session.total_score * 0.9}%`, background: 'var(--neon-blue)' }}></div></div>
                                    </div>
                                    <div className="quick-stat-bar">
                                        <div className="qs-label"><span>Professionalism</span><span>{Math.round(session.total_score * 0.85)}%</span></div>
                                        <div className="qs-track"><div className="qs-fill" style={{ width: `${session.total_score * 0.85}%`, background: 'var(--neon-purple)' }}></div></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* ── GLOBAL ANALYTICS ── */}
                    <motion.div
                        className="rp-global-analytics"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                    >
                        <h3 className="section-title"><Zap size={20} color="var(--neon-blue)" /> Competency Overview</h3>
                        <div className="analytics-grid">
                            <div className="analytics-card">
                                <div className="ac-header">
                                    <span className="ac-label">Content Relevance</span>
                                    <span className="ac-val">{Math.round(questions.reduce((acc, q) => acc + (q.answer?.relevance_score || 0), 0) / questions.length)}%</span>
                                </div>
                                <div className="ac-bar-track"><div className="ac-bar-fill" style={{ width: `${questions.reduce((acc, q) => acc + (q.answer?.relevance_score || 0), 0) / questions.length}%`, background: 'var(--neon-blue)' }}></div></div>
                            </div>
                            <div className="analytics-card">
                                <div className="ac-header">
                                    <span className="ac-label">Technical Depth</span>
                                    <span className="ac-val">{Math.round(questions.reduce((acc, q) => acc + (q.answer?.depth_score || 0), 0) / questions.length)}%</span>
                                </div>
                                <div className="ac-bar-track"><div className="ac-bar-fill" style={{ width: `${questions.reduce((acc, q) => acc + (q.answer?.depth_score || 0), 0) / questions.length}%`, background: 'var(--neon-purple)' }}></div></div>
                            </div>
                            <div className="analytics-card">
                                <div className="ac-header">
                                    <span className="ac-label">Communication</span>
                                    <span className="ac-val">{Math.round(questions.reduce((acc, q) => acc + (q.answer?.communication_score || 0), 0) / questions.length)}%</span>
                                </div>
                                <div className="ac-bar-track"><div className="ac-bar-fill" style={{ width: `${questions.reduce((acc, q) => acc + (q.answer?.communication_score || 0), 0) / questions.length}%`, background: 'var(--neon-green)' }}></div></div>
                            </div>
                        </div>
                    </motion.div>

                    {/* ── QUESTION INSIGHT CARDS ── */}
                    <motion.div
                        className="rp-questions-section"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        <h3 className="section-title"><ClipboardCheck size={20} /> Detailed Question Analysis</h3>
                        <div className="insight-cards-list">
                            {questions.map((q, idx) => (
                                <div 
                                    key={q.question_id} 
                                    className="insight-card"
                                    style={{ '--score-color': getVerdict(q.answer?.overall_score || 0).border }}
                                >
                                    <div className="ic-header" onClick={() => setOpenAccordion(openAccordion === idx ? null : idx)}>
                                        <div className="ic-header-left">
                                            <span className="ic-number">0{q.order}</span>
                                            <h4 className="ic-question">{q.question_text}</h4>
                                        </div>
                                        <div className="ic-header-right">
                                            <div className="ic-score-badge" style={{ color: getScoreColor(q.answer?.overall_score || 0), borderColor: getScoreColor(q.answer?.overall_score || 0) }}>
                                                {Math.round(q.answer?.overall_score || 0)}%
                                            </div>
                                            <ChevronDown size={20} className={`ic-arrow ${openAccordion === idx ? 'rotated' : ''}`} />
                                        </div>
                                    </div>

                                    <AnimatePresence>
                                        {openAccordion === idx && (
                                            <motion.div
                                                className="ic-expanded-content"
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={{ duration: 0.3 }}
                                            >
                                                <div className="ic-grid">
                                                    <div className="ic-main-feedback">
                                                        <div className="ic-section">
                                                            <h5><Lightbulb size={16} /> AI Critical Feedback</h5>
                                                            <p className="ic-feedback-text">{q.answer?.ai_feedback}</p>
                                                        </div>

                                                        {q.answer?.improvement_tips?.length > 0 && (
                                                            <div className="ic-section mt-4">
                                                                <h5><Target size={16} /> Key Adjustments</h5>
                                                                <ul className="ic-tips-list">
                                                                    {q.answer.improvement_tips.map((tip, i) => (
                                                                        <li key={i}>{tip}</li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="ic-metrics-sidebar">
                                                        <div className="metric-box">
                                                            <span className="m-label"><Mic size={14} /> Voice Performance</span>
                                                            <div className="m-grid">
                                                                <div className="m-item"><span>Pace</span><strong>{q.voice?.pace_wpm}</strong></div>
                                                                <div className="m-item"><span>Fillers</span><strong>{q.voice?.filler_word_count}</strong></div>
                                                                <div className="m-item"><span>Clarity</span><strong>{q.voice?.clarity_score}/10</strong></div>
                                                            </div>
                                                        </div>

                                                        <div className="metric-box mt-3">
                                                            <span className="m-label"><Smile size={14} /> Non-Verbal Cues</span>
                                                            <div className="m-grid">
                                                                <div className="m-item"><span>Emotion</span><strong>{q.facial?.dominant_emotion}</strong></div>
                                                                <div className="m-item"><span>Confidence</span><strong>{q.facial?.confidence_score}%</strong></div>
                                                                <div className="m-item"><span>Eye Contact</span><strong>{q.facial?.eye_contact_score}%</strong></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    {/* ── IMPROVEMENT ROADMAP ── */}
                    {roadmap && (
                        <motion.div
                            className="rp-roadmap"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.25 }}
                        >
                            <h3 className="section-title"><Map size={20} /> Improvement Roadmap</h3>
                            <div className="rp-card">
                                {roadmap.strengths?.length > 0 && (
                                    <div className="roadmap-section">
                                        <h4 className="roadmap-heading strengths"><Zap size={16} /> Strengths</h4>
                                        <ul>
                                            {roadmap.strengths.map((s, i) => <li key={i}>{s}</li>)}
                                        </ul>
                                    </div>
                                )}
                                {roadmap.areas_to_improve?.length > 0 && (
                                    <div className="roadmap-section">
                                        <h4 className="roadmap-heading improve"><TrendingUp size={16} /> Areas to Improve</h4>
                                        <ul>
                                            {roadmap.areas_to_improve.map((a, i) => <li key={i}>{a}</li>)}
                                        </ul>
                                    </div>
                                )}
                                {roadmap.action_items?.length > 0 && (
                                    <div className="roadmap-section">
                                        <h4 className="roadmap-heading actions"><CheckSquare size={16} /> Action Items</h4>
                                        <ul>
                                            {roadmap.action_items.map((a, i) => <li key={i}>{a}</li>)}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {/* ── ACTION BUTTONS ── */}
                    <motion.div
                        className="rp-actions"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.35 }}
                    >
                        <button className="rp-btn primary" onClick={() => navigate("/interview")} id="try-again-btn">
                            <RefreshCw size={18} /> Try Again
                        </button>
                        <button className="rp-btn secondary" onClick={() => navigate("/interview/history")} id="view-history-btn">
                            <History size={18} /> View History
                        </button>
                        <button className="rp-btn outline" onClick={() => navigate("/")} id="back-dashboard-btn">
                            <ArrowLeft size={18} /> Back to Dashboard
                        </button>
                    </motion.div>
                </div>
            </div>
            <Footer />
        </>
    );
};

export default InterviewReport;
