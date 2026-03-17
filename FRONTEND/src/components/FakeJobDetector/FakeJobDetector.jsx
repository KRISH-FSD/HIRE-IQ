// FakeJobDetector.jsx — Real-Time Fake Job Detection Component
// Redesigned to match HireIQ white-mode glassmorphism UI
import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { io } from "socket.io-client";
import axios from "axios";
import {
    RadarChart, Radar, PolarGrid, PolarAngleAxis,
    ResponsiveContainer, Tooltip
} from "recharts";
import {
    Shield, Zap, RotateCcw, Download, AlertTriangle,
    CheckCircle, Search, Cpu, Globe, BarChart3,
    Brain, Building2, TrendingUp, CircleDollarSign, 
    Mail, ShieldAlert, Bot, Info, Check, LinkIcon, ClipboardList,
    Loader2, Circle
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import Scene3D from "../../components/Scene3D/Scene3D";
import "./FakeJobDetector.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const STAGES = [
    { id: "parsing", label: "Parsing Job Content", icon: <Search size={16} /> },
    { id: "nlp", label: "NLP Red-Flag Analysis", icon: <Brain size={16} /> },
    { id: "whois", label: "WHOIS Domain Age Check", icon: <Globe size={16} /> },
    { id: "company_api", label: "Company Footprint Scan", icon: <Building2 size={16} /> },
    { id: "company", label: "Company Verification", icon: <Building2 size={16} /> },
    { id: "salary_bench", label: "Salary Benchmarking", icon: <TrendingUp size={16} /> },
    { id: "salary", label: "Salary Anomaly Check", icon: <CircleDollarSign size={16} /> },
    { id: "contact", label: "Contact Legitimacy Scan", icon: <Mail size={16} /> },
    { id: "phishing", label: "Phishing Link Scanner", icon: <ShieldAlert size={16} /> },
    { id: "pattern", label: "LLM Scam Classifier (AI)", icon: <Bot size={16} /> },
    { id: "scoring", label: "Computing Risk Score", icon: <BarChart3 size={16} /> },
];

export default function FakeJobDetector() {
    const { isLightMode } = useTheme();
    const { isAuthenticated } = useAuth();
    const [mode, setMode] = useState("paste");
    const [input, setInput] = useState("");
    const [jobData, setJobData] = useState(null);
    const [stageIdx, setStageIdx] = useState(-1);
    const [logs, setLogs] = useState([]);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [live, setLive] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const sockRef = useRef(null);
    const logsEnd = useRef(null);
    const timeoutRef = useRef(null);

    useEffect(() => {
        logsEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [logs]);

    useEffect(() => {
        return () => {
            sockRef.current?.disconnect();
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    /* ── SocketIO connection ─────────────────────────── */
    const connect = useCallback((sid) => {
        if (sockRef.current) sockRef.current.disconnect();
        const s = io(API, {
            withCredentials: true,
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: 3,
            reconnectionDelay: 1000,
            timeout: 10000,
        });

        s.on("connect", () => {
            setLive(true);
            setConnecting(false);
            s.emit("start_detection", { sessionId: sid });
        });

        s.on("connect_error", (err) => {
            setError(`Connection failed: ${err.message}. Please try again.`);
            setLive(false);
            setConnecting(false);
        });

        s.on("detection_stage", ({ stage, message, detail }) => {
            setStageIdx(STAGES.findIndex(x => x.id === stage));
            setLogs(p => [...p, { type: "stage", message, detail, ts: new Date().toLocaleTimeString() }]);
        });

        s.on("detection_flag", (flag) => {
            setLogs(p => [...p, { type: "flag", ...flag, ts: new Date().toLocaleTimeString() }]);
        });

        s.on("detection_info", ({ msg }) => {
            setLogs(p => [...p, { type: "info", message: msg, ts: new Date().toLocaleTimeString() }]);
        });

        s.on("detection_complete", (r) => {
            setResult(r);
            setLive(false);
            setConnecting(false);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            s.disconnect();
        });

        s.on("detection_error", ({ message }) => {
            setError(message);
            setLive(false);
            setConnecting(false);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            s.disconnect();
        });

        sockRef.current = s;

        timeoutRef.current = setTimeout(() => {
            if (!result) {
                setError("Analysis timed out. The server may be overloaded. Please try again.");
                setLive(false);
                setConnecting(false);
                s.disconnect();
            }
        }, 120000);
    }, []);

    /* ── Analyze action ──────────────────────────────── */
    const analyze = async () => {
        if (!input.trim()) return;
        
        if (!isAuthenticated) { 
            setError("Please log in to use the Fake Job Detector."); 
            return; 
        }

        setResult(null); setError(null); setLogs([]); setStageIdx(-1); setJobData(null);
        setConnecting(true);

        try {
            const { data } = await api.post(
                `/api/fake-job/analyze`,
                { mode, input: input.trim() }
            );
            setJobData(data.jobPreview);
            connect(data.sessionId);
        } catch (e) {
            setConnecting(false);
            if (e.response?.status === 401) setError("Your session has expired. Please log in again.");
            else if (e.response?.status === 400) setError(e.response?.data?.message || "Invalid input.");
            else if (e.response?.status === 422) setError(e.response?.data?.message || "Could not process. Try pasting the job text instead.");
            else setError(e.response?.data?.message || "Analysis failed. Please check your connection.");
        }
    };

    const reset = () => {
        sockRef.current?.disconnect();
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setInput(""); setJobData(null); setResult(null); setError(null);
        setStageIdx(-1); setLogs([]); setLive(false); setConnecting(false);
    };

    const riskLevel = result
        ? result.risk_score >= 70 ? "high" : result.risk_score >= 35 ? "medium" : "low"
        : null;

    const radarData = result?.dimensions
        ? Object.entries(result.dimensions).map(([k, v]) => ({
            subject: k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
            score: v, fullMark: 100
        })) : [];

    const isAnalyzing = live || connecting;

    return (
        <div className="fjd-page">
            {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
            {/* ══════ HERO ══════ */}
            {!isAnalyzing && !result && (
                <motion.div className="fjd-hero"
                    initial={{ opacity: 0, y: -15 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="fjd-badges">
                        <span className="fjd-badge fjd-badge-purple">
                            <Shield size={13} /> AI-Powered Detection
                        </span>
                        <span className="fjd-badge fjd-badge-blue">
                            <Cpu size={13} /> 11-Layer Analysis
                        </span>
                    </div>
                    <h1 className="fjd-hero-title">
                        Detect <span className="fjd-gradient-text">Fake Jobs</span> Instantly
                    </h1>
                    <p className="fjd-hero-subtitle">
                        Paste a job description or URL to instantly scan for fraud with our
                        real-time 11-layer detection engine powered by NLP, WHOIS, and AI.
                    </p>
                </motion.div>
            )}

            {/* ══════ FEATURES ══════ */}
            {!isAnalyzing && !result && (
                <motion.div className="fjd-features-strip"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                    {[
                        { icon: <Brain size={24} />, title: "NLP Pattern Scan", desc: "28+ scam pattern detection" },
                        { icon: <Globe size={24} />, title: "WHOIS Verification", desc: "Domain age & registration check" },
                        { icon: <Bot size={24} />, title: "AI Deep Analysis", desc: "Claude AI semantic classifier" },
                        { icon: <BarChart3 size={24} />, title: "Risk Scoring", desc: "Weighted 10-dimension score" },
                    ].map((f, i) => (
                        <div className="fjd-feature-chip" key={i}>
                            <span className="fjd-feat-icon">{f.icon}</span>
                            <div>
                                <p className="fjd-feat-title">{f.title}</p>
                                <p className="fjd-feat-desc">{f.desc}</p>
                            </div>
                        </div>
                    ))}
                </motion.div>
            )}

            {/* ══════ INPUT ══════ */}
            <AnimatePresence>
                {!isAnalyzing && !result && (
                    <motion.div className="fjd-input-section"
                        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }} transition={{ delay: 0.15 }}>
                        <div className="fjd-card">
                            <div className="fjd-mode-tabs">
                                {["paste", "url"].map(m => (
                                    <button key={m}
                                        className={`fjd-mode-tab ${mode === m ? "active" : ""}`}
                                        onClick={() => { setMode(m); setError(null); }}>
                                        {m === "url" ? <><LinkIcon size={14} /> Job URL</> : <><ClipboardList size={14} /> Paste Text</>}
                                    </button>
                                ))}
                            </div>

                            {mode === "url" ? (
                                <input type="url" value={input}
                                    onChange={e => setInput(e.target.value)}
                                    onKeyDown={e => e.key === "Enter" && analyze()}
                                    className="fjd-url-input"
                                    placeholder="https://linkedin.com/jobs/view/... or any job URL" />
                            ) : (
                                <textarea rows={9} value={input}
                                    onChange={e => setInput(e.target.value)}
                                    className="fjd-textarea"
                                    placeholder="Paste the full job description here..." />
                            )}

                            {error && !isAnalyzing && (
                                <div className="fjd-error">
                                    <AlertTriangle size={15} /> {error}
                                </div>
                            )}

                            <button onClick={analyze} disabled={!input.trim()}
                                className="fjd-analyze-btn">
                                <Zap size={17} /> Analyze in Real-Time
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ══════ CONNECTING ══════ */}
            <AnimatePresence>
                {connecting && !live && (
                    <motion.div className="fjd-connecting"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <div className="fjd-connecting-inner">
                            <div className="fjd-spinner" />
                            <span className="fjd-connecting-text">Connecting to detection engine...</span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ══════ STREAM ══════ */}
            <AnimatePresence>
                {(live || (logs.length > 0 && !result)) && (
                    <motion.div className="fjd-stream"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        {/* Pipeline sidebar */}
                        <div className="fjd-pipeline">
                            {jobData && (
                                <div className="fjd-analyzing-info">
                                    <div className="fjd-analyzing-label">Analyzing</div>
                                    <div className="fjd-analyzing-title">{jobData.title}</div>
                                    {jobData.company && (
                                        <div className="fjd-analyzing-company">{jobData.company}</div>
                                    )}
                                </div>
                            )}
                            <div className="fjd-stages">
                                {STAGES.map((s, i) => {
                                    const st = i < stageIdx ? "done" : i === stageIdx ? "active" : "wait";
                                    return (
                                        <div key={s.id} className={`fjd-stage ${st}`}>
                                            <span className="fjd-stage-icon">{s.icon}</span>
                                            <span className="fjd-stage-label">{s.label}</span>
                                            <span className="fjd-stage-status">
                                                {st === "done" ? <Check size={14} color="#16a34a" /> : st === "active" ? <Loader2 size={14} className="fjd-spin" /> : <Circle size={14} />}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="fjd-progress-track">
                                <div className="fjd-progress-bar"
                                    style={{ width: `${((stageIdx + 1) / STAGES.length) * 100}%` }} />
                            </div>
                        </div>

                        {/* Terminal */}
                        <div className="fjd-terminal">
                            <div className="fjd-terminal-header">
                                <div className="fjd-terminal-dots">
                                    <span /><span /><span />
                                </div>
                                <span className="fjd-terminal-title">hireiq-detection-stream</span>
                                <div className="fjd-live-badge">
                                    <span className="fjd-live-dot" /> LIVE
                                </div>
                            </div>
                            <div className="fjd-terminal-body">
                                {logs.map((l, i) => (
                                    <div className="fjd-log-entry" key={i}>
                                        {l.type === "stage" ? (
                                            <div className="fjd-log-stage">
                                                <span className="fjd-log-ts">{l.ts}</span>
                                                <span className="fjd-log-tag">[STAGE] </span>
                                                <span className="fjd-log-msg">{l.message}</span>
                                                {l.detail && <div className="fjd-log-detail">↳ {l.detail}</div>}
                                            </div>
                                        ) : l.type === "flag" ? (
                                            <div className={`fjd-log-flag ${l.severity}`}>
                                                <div className="fjd-flag-header">
                                                    <span className={`fjd-flag-dot ${l.severity}`} />
                                                    <span className={`fjd-flag-name ${l.severity}`}>{l.flag}</span>
                                                    <span className={`fjd-flag-sev ${l.severity}`}>{l.severity}</span>
                                                </div>
                                                {l.evidence && <div className="fjd-flag-evidence">↳ {l.evidence}</div>}
                                            </div>
                                        ) : (
                                            <div className="fjd-log-info">
                                                <span className="fjd-log-info-tag">[INFO] </span>
                                                <span className="fjd-log-info-msg">{l.message}</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <div ref={logsEnd} />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ══════ ERROR (live) ══════ */}
            <AnimatePresence>
                {error && isAnalyzing && (
                    <motion.div className="fjd-live-error"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                        <AlertTriangle size={36} color="#dc2626" />
                        <p className="fjd-live-error-text">{error}</p>
                        <button onClick={reset} className="fjd-retry-btn">
                            <RotateCcw size={15} /> Try Again
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ══════ RESULTS ══════ */}
            <AnimatePresence>
                {result && (
                    <motion.div className="fjd-results"
                        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

                        {/* Verdict */}
                        <div className={`fjd-verdict ${riskLevel}`}>
                            <span className="fjd-verdict-emoji">
                                {riskLevel === "high" ? <ShieldAlert size={40} /> : riskLevel === "medium" ? <AlertTriangle size={40} /> : <CheckCircle size={40} />}
                            </span>
                            <div className="fjd-verdict-body">
                                <div className="fjd-verdict-label-sm">Detection Result</div>
                                <div className="fjd-verdict-title">
                                    {riskLevel === "high"
                                        ? "HIGH RISK — Likely Fraudulent"
                                        : riskLevel === "medium"
                                            ? "MEDIUM RISK — Proceed with Caution"
                                            : "LOW RISK — Appears Legitimate"}
                                </div>
                                <p className="fjd-verdict-summary">{result.ai_summary}</p>
                            </div>
                            <div className="fjd-verdict-score">
                                <div className="fjd-score-big">{result.risk_score}</div>
                                <div className="fjd-score-max">/ 100</div>
                            </div>
                        </div>

                        {/* Flags + Radar */}
                        <div className="fjd-detail-grid">
                            <div className="fjd-detail-card">
                                <div className="fjd-detail-title">
                                    Red Flags
                                    <span className="fjd-flag-count">{result.red_flags.length}</span>
                                </div>
                                {result.red_flags.length === 0 ? (
                                    <div className="fjd-no-flags">
                                        <CheckCircle size={28} style={{ marginBottom: 8 }} />
                                        <br />No flags detected
                                    </div>
                                ) : (
                                    <div className="fjd-flags-list">
                                        {result.red_flags.map((f, i) => (
                                            <div key={i} className={`fjd-result-flag ${f.severity}`}>
                                                <div className={`fjd-result-flag-name ${f.severity}`}>{f.flag}</div>
                                                {f.evidence && <div className="fjd-result-flag-evidence">↳ {f.evidence}</div>}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="fjd-detail-card">
                                <div className="fjd-detail-title">Risk Radar</div>
                                <ResponsiveContainer width="100%" height={260}>
                                    <RadarChart data={radarData}>
                                        <PolarGrid stroke="rgba(124,58,237,0.2)" />
                                        <PolarAngleAxis dataKey="subject"
                                            tick={{ fontSize: 10, fill: "#64748b", fontWeight: 600 }} />
                                        <Radar dataKey="score" stroke="#7c3aed" fill="#8b5cf6"
                                            fillOpacity={0.1} strokeWidth={3} />
                                        <Tooltip
                                            contentStyle={{
                                                background: "rgba(15, 23, 42, 0.9)",
                                                border: "none",
                                                borderRadius: 16,
                                                fontSize: 12,
                                                color: "white",
                                                boxShadow: "0 10px 25px rgba(0,0,0,0.2)"
                                            }}
                                            itemStyle={{ color: "#10b981" }}
                                            formatter={v => [`${v}/100`, "Risk"]} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Safety Tips */}
                        {result.safety_tips?.length > 0 && (
                            <div className="fjd-tips">
                                <div className="fjd-tips-title"><Info size={18} /> Safety Recommendations</div>
                                {result.safety_tips.map((t, i) => (
                                    <div key={i} className="fjd-tip-item">{t}</div>
                                ))}
                            </div>
                        )}

                        {/* Actions */}
                        <div className="fjd-actions">
                            <button onClick={reset} className="fjd-btn-primary">
                                <RotateCcw size={15} /> Analyze Another
                            </button>
                            <button className="fjd-btn-secondary">
                                <Download size={15} /> Export Report
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
