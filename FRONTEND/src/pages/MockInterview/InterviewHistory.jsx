import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { 
    MicOff, Rocket, Target, ArrowLeft, 
    CheckCircle2, Clock, ChevronRight
} from "lucide-react";
import { getHistory } from "../../services/interviewApi";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import { useTheme } from "../../context/ThemeContext";
import "./InterviewHistory.css";

const InterviewHistory = () => {
    const navigate = useNavigate();
    const { isLightMode } = useTheme();
    const [sessions, setSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const data = await getHistory();
                setSessions(data.sessions || []);
            } catch (err) {
                setError("Failed to load history.");
            }
            setLoading(false);
        };
        fetchHistory();
    }, []);

    const getVerdictBadge = (verdict) => {
        const styles = {
            Strong: { bg: "rgba(34,197,94,0.1)", color: "#16a34a", border: "rgba(34,197,94,0.2)" },
            Good: { bg: "rgba(59,130,246,0.1)", color: "#2563eb", border: "rgba(59,130,246,0.2)" },
            "Needs Improvement": { bg: "rgba(234,179,8,0.1)", color: "#ca8a04", border: "rgba(234,179,8,0.2)" },
            Pending: { bg: "rgba(107,114,128,0.08)", color: "#6b7280", border: "rgba(107,114,128,0.15)" },
        };
        return styles[verdict] || styles.Pending;
    };

    const getScoreColor = (score) => {
        if (score >= 80) return "#22c55e";
        if (score >= 65) return "#eab308";
        if (score >= 45) return "#f97316";
        return "#ef4444";
    };

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="ih-page">
                    {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                    <div className="ih-loading">
                        <div className="ih-spinner"></div>
                        <h2>Loading History...</h2>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <Navbar />
            <div className="ih-page">
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}

                {/* Header */}
                <motion.div
                    className="ih-header"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <div className="ih-badges">
                        <span className="badge badge-purple">Interview History</span>
                        <span className="badge badge-blue">Progress Tracker</span>
                    </div>
                    <h1 className="ih-title">
                        Your <span className="gradient-text">Sessions</span>
                    </h1>
                    <p className="ih-subtitle">
                        Track your progress across all mock interview sessions.
                    </p>
                </motion.div>

                <div className="ih-content">
                    {error && <div className="ih-error">{error}</div>}

                    {sessions.length === 0 ? (
                        <motion.div
                            className="ih-empty"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                        >
                            <span className="empty-icon"><MicOff size={48} /></span>
                            <h3>No Sessions Yet</h3>
                            <p>Start your first mock interview to see your history here.</p>
                            <button
                                className="ih-start-btn"
                                onClick={() => navigate("/interview")}
                                id="start-first-interview-btn"
                            >
                                <Rocket size={18} /> Start Interview
                            </button>
                        </motion.div>
                    ) : (
                        <div className="ih-sessions-list">
                            {sessions.map((s, idx) => {
                                const badge = getVerdictBadge(s.verdict);
                                return (
                                    <motion.div
                                        key={s.id}
                                        className="ih-session-card"
                                        onClick={() => navigate(`/interview/report/${s.id}`)}
                                        initial={{ opacity: 0, y: 16 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.05 }}
                                        whileHover={{ y: -3 }}
                                        id={`session-card-${s.id}`}
                                    >
                                        <div className="session-left">
                                            <div className="session-score-circle" style={{ "--sc": getScoreColor(s.total_score || 0) }}>
                                                <svg viewBox="0 0 60 60">
                                                    <circle cx="30" cy="30" r="24" className="ring-bg" />
                                                    <circle
                                                        cx="30" cy="30" r="24"
                                                        className="ring-fill"
                                                        style={{
                                                            strokeDashoffset: 150.8 - (150.8 * Math.min(s.total_score || 0, 100)) / 100,
                                                        }}
                                                    />
                                                </svg>
                                                <span className="session-score-val">{Math.round(s.total_score || 0)}</span>
                                            </div>
                                        </div>

                                        <div className="session-middle">
                                            <span className="session-role">{s.job_role || "Interview"}</span>
                                            <span className="session-meta">
                                                {s.difficulty} • {s.num_questions} Qs • {s.feedback_style}
                                            </span>
                                            <span className="session-date">
                                                {s.created_at
                                                    ? new Date(s.created_at).toLocaleDateString("en-US", {
                                                        month: "short", day: "numeric", year: "numeric",
                                                    })
                                                    : ""}
                                            </span>
                                        </div>

                                        <div className="session-right">
                                            <span
                                                className="session-verdict-badge"
                                                style={{ background: badge.bg, color: badge.color, borderColor: badge.border }}
                                            >
                                                {s.verdict}
                                            </span>
                                            <span className="session-status">
                                                {s.status === "completed" ? <><CheckCircle2 size={14} /> Completed</> : <><Clock size={14} /> In Progress</>}
                                            </span>
                                            <span className="session-arrow"><ChevronRight size={18} /></span>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}

                    {/* Action */}
                    <div className="ih-actions">
                        <button className="ih-btn primary" onClick={() => navigate("/interview")} id="new-interview-btn">
                            <Target size={18} /> New Interview
                        </button>
                        <button className="ih-btn outline" onClick={() => navigate("/")} id="back-home-btn">
                            <ArrowLeft size={18} /> Back to Home
                        </button>
                    </div>
                </div>
            </div>
            <Footer />
        </>
    );
};

export default InterviewHistory;
