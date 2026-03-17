import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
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
        if (score >= 80) return { label: "Excellent", icon: <Trophy />, bg: "#f0fdf4", border: "#22c55e" };
        if (score >= 65) return { label: "Good", icon: <CheckCircle2 />, bg: "#eff6ff", border: "#3b82f6" };
        if (score >= 45) return { label: "Needs Work", icon: <Search />, bg: "#fefce8", border: "#eab308" };
        return { label: "Poor", icon: <AlertTriangle />, bg: "#fef2f2", border: "#ef4444" };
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
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="rp-badges">
                        <span className="badge badge-purple">Interview Report</span>
                        <span className="badge badge-blue">{session.job_role}</span>
                    </div>
                    <h1 className="rp-title">
                        Session <span className="gradient-text">Report</span>
                    </h1>
                </motion.div>

                <div className="rp-content">
                    {/* ── HERO SCORE CARD ── */}
                    <motion.div
                        className="rp-hero-card"
                        style={{ background: verdict.bg, borderColor: verdict.border }}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                    >
                        <div className="hero-top">
                            <span className="hero-icon">{verdict.icon}</span>
                            <div>
                                <h2 className="hero-verdict" style={{ color: verdict.border }}>{verdict.label}</h2>
                                <p className="hero-meta">
                                    {session.job_role} • {session.difficulty} • {session.num_questions} Questions • {session.feedback_style}
                                </p>
                            </div>
                        </div>

                        <div className="hero-score-ring">
                            <svg viewBox="0 0 120 120" className="score-ring-svg">
                                <circle cx="60" cy="60" r="50" className="ring-bg" />
                                <circle
                                    cx="60" cy="60" r="50"
                                    className="ring-fill"
                                    style={{
                                        stroke: verdict.border,
                                        strokeDashoffset: 314.16 - (314.16 * Math.min(session.total_score || 0, 100)) / 100,
                                    }}
                                />
                            </svg>
                            <div className="score-center">
                                <span className="score-num">{Math.round(session.total_score || 0)}</span>
                                <span className="score-of">/100</span>
                            </div>
                        </div>

                        <p className="hero-date">
                            {session.created_at ? new Date(session.created_at).toLocaleDateString("en-US", {
                                weekday: "long", year: "numeric", month: "long", day: "numeric"
                            }) : ""}
                        </p>
                    </motion.div>

                    {/* ── PER-QUESTION ACCORDION ── */}
                    <motion.div
                        className="rp-questions-section"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 }}
                    >
                    <h3 className="section-title"><ClipboardCheck size={20} /> Per-Question Breakdown</h3>
                        <div className="rp-accordion">
                            {questions.map((q, idx) => (
                                <div
                                    key={q.question_id}
                                    className={`accordion-item ${openAccordion === idx ? "open" : ""}`}
                                >
                                    <button
                                        className="accordion-trigger"
                                        onClick={() => setOpenAccordion(openAccordion === idx ? null : idx)}
                                        id={`question-accordion-${idx}`}
                                    >
                                        <span className="acc-q-num">Q{q.order}</span>
                                        <span className="acc-q-text">{q.question_text}</span>
                                        <span className="acc-score" style={{ color: getScoreColor(q.answer?.overall_score || 0) }}>
                                            {Math.round(q.answer?.overall_score || 0)}
                                        </span>
                                        <span className={`acc-arrow ${openAccordion === idx ? "open" : ""}`}><ChevronDown size={18} /></span>
                                    </button>

                                    {openAccordion === idx && (
                                        <motion.div
                                            className="accordion-content"
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            transition={{ duration: 0.3 }}
                                        >
                                            {/* Scores */}
                                            {q.answer && (
                                                <div className="acc-scores">
                                                    <div className="acc-score-item">
                                                        <span className="acc-sl">Relevance</span>
                                                        <span className="acc-sv">{q.answer.relevance_score}</span>
                                                    </div>
                                                    <div className="acc-score-item">
                                                        <span className="acc-sl">Depth</span>
                                                        <span className="acc-sv">{q.answer.depth_score}</span>
                                                    </div>
                                                    <div className="acc-score-item">
                                                        <span className="acc-sl">Communication</span>
                                                        <span className="acc-sv">{q.answer.communication_score}</span>
                                                    </div>
                                                </div>
                                            )}

                                            {/* AI Feedback */}
                                            {q.answer?.ai_feedback && (
                                                <div className="acc-feedback">
                                                    <h5><Lightbulb size={16} /> AI Feedback</h5>
                                                    <p>{q.answer.ai_feedback}</p>
                                                </div>
                                            )}

                                            {/* Voice stats */}
                                            {q.voice && (
                                                <div className="acc-voice">
                                                    <h5><Mic size={16} /> Voice Analysis</h5>
                                                    <div className="voice-stats-row">
                                                        <span>Pace: <strong>{q.voice.pace_wpm} WPM</strong></span>
                                                        <span>Clarity: <strong>{q.voice.clarity_score}</strong></span>
                                                        <span>Fillers: <strong>{q.voice.filler_word_count}</strong></span>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Facial */}
                                            {q.facial && (
                                                <div className="acc-facial">
                                                    <h5><Smile size={16} /> Facial Analysis</h5>
                                                    <div className="voice-stats-row">
                                                        <span>Emotion: <strong>{q.facial.dominant_emotion}</strong></span>
                                                        <span>Confidence: <strong>{q.facial.confidence_score}%</strong></span>
                                                        <span>Eye Contact: <strong>{q.facial.eye_contact_score}%</strong></span>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Improvement tips */}
                                            {q.answer?.improvement_tips?.length > 0 && (
                                                <div className="acc-tips">
                                                    <h5><Target size={16} /> Improvement Tips</h5>
                                                    <ul>
                                                        {q.answer.improvement_tips.map((tip, i) => (
                                                            <li key={i}>{tip}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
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
