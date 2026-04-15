import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, Search, BarChart3, Lightbulb,
  CheckCircle2, AlertCircle, XCircle, AlertTriangle,
  Sparkles, Bot, ArrowRight, FileText, Paperclip,
  UploadCloud, User, Calendar, GraduationCap,
  Layout, MousePointer2, X, Rocket, ChevronDown,
  Info, ShieldCheck, Zap, Briefcase
} from "lucide-react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import Scene3D from "../../components/Scene3D/Scene3D";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import { useTheme } from "../../context/ThemeContext";
import ResumeGenerator from "./ResumeGenerator";
import "./ATSAnalyzer.css";
import "./ResumeGenerator.css";

const ATS_FEATURES = [
  { icon: <ShieldCheck size={22} />, title: "ATS Validation", desc: "Enterprise-grade resume parsing" },
  { icon: <Zap size={22} />, title: "Keyword Optimization", desc: "Identify critical missing industry terms" },
  { icon: <BarChart3 size={22} />, title: "Score Breakdown", desc: "Quantitative metrics for every section" },
  { icon: <Bot size={22} />, title: "AI Insights", desc: "Deep semantic career suggestions" },
];

const ATSAnalyzer = () => {
  const [resume, setResume] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [activeTab, setActiveTab] = useState("analyzer"); // 'analyzer' or 'generator'
  const { isLightMode } = useTheme();
  const fileInputRef = useRef(null);

  const loadingSteps = [
    "Extracting document text...",
    "Normalizing skill aliases...",
    "Computing TF-IDF matrices...",
    "Extracting project semantics...",
    "Structuring priority gaps...",
    "Generating intelligence report..."
  ];

  useEffect(() => {
    let interval;
    if (loading) {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev < loadingSteps.length - 1 ? prev + 1 : prev));
      }, 500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Smooth scroll to results
  useEffect(() => {
    if (results) {
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [results]);

  // ------- FILE HANDLING -------
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    if (e.type === "dragleave") setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setResume(e.dataTransfer.files[0]);
      setError("");
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResume(e.target.files[0]);
      setError("");
    }
  };

  const removeFile = () => {
    setResume(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ------- SUBMIT ANALYSIS -------
  const handleSubmit = async () => {
    if (!resume) return setError("Please upload your resume");
    if (!jobDescription.trim()) return setError("Please paste the job description");

    setLoading(true);
    setError("");
    setResults(null);

    const formData = new FormData();
    formData.append("resume", resume);
    formData.append("job_description", jobDescription);

    try {
      const token = localStorage.getItem("hireiq_token");
      const res = await fetch("http://127.0.0.1:5000/api/ats-check", {
        method: "POST",
        body: formData,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setResults(data);
      }
    } catch (err) {
      setError("Could not connect to backend. Please ensure the server is active.");
    } finally {
      setLoading(false);
    }
  };

  // ------- HELPERS -------
  const getScoreColor = (score) => {
    if (score >= 75) return "#10b981"; // Emerald
    if (score >= 50) return "#f59e0b"; // Amber
    if (score >= 30) return "#f97316"; // Orange
    return "#ef4444"; // Red
  };

  const getVerdictDetails = (status) => {
    const verdicts = {
      strong_match: { color: "#10b981", icon: <CheckCircle2 size={32} />, label: "Strong Match", class: "verdict-strong" },
      good_match: { color: "#3b82f6", icon: <CheckCircle2 size={32} />, label: "Good Match", class: "verdict-good" },
      possible_fit: { color: "#f59e0b", icon: <Info size={32} />, label: "Possible Fit", class: "verdict-possible" },
      weak_match: { color: "#f97316", icon: <AlertTriangle size={32} />, label: "Weak Match", class: "verdict-weak" },
      rejected: { color: "#ef4444", icon: <XCircle size={32} />, label: "Not Recommended", class: "verdict-low" },
    };
    return verdicts[status] || verdicts.weak_match;
  };

  const heroText = "ATS Master: Intelligent Resume Scan";

  return (
    <>
      <Navbar />

      <div className={`mode-toggle-container ${isLightMode ? 'light-mode' : 'dark-mode'}`}>
        <div className="mode-toggle">
          <button
            className={`mode-btn ${activeTab === "analyzer" ? "active" : ""}`}
            onClick={() => setActiveTab("analyzer")}
          >
            <ShieldCheck size={18} /> ATS Analyzer
          </button>
          <button
            className={`mode-btn ${activeTab === "generator" ? "active" : ""}`}
            onClick={() => setActiveTab("generator")}
          >
            <Sparkles size={18} /> Resume Generator
          </button>
        </div>
      </div>

      {activeTab === "generator" ? (
        <div className={isLightMode ? "ats-page light-mode" : "ats-modern-container dark-mode"}>
          {!isLightMode && <BackgroundDecorations />}
          <ResumeGenerator />
        </div>
      ) : isLightMode ? (
        <div className="ats-page">
          <Scene3D />
          {/* ═══════ ORIGINAL HERO ═══════ */}
          <header className="ats-hero">
            <motion.div
              className="ats-hero-content"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <div className="ats-badges">
                <span className="badge badge-purple">ATS Optimized</span>
                <span className="badge badge-blue">AI Powered</span>
              </div>
              <h1 className="ats-hero-title">
                Perfect Your Resume <span className="space" />
                <span className="gradient-text">For Every Job.</span>
              </h1>
              <p className="ats-hero-subtitle">
                Beat the bots and land more interviews with our enterprise-grade ATS scanner.
                Get precise keyword analysis and structure validation in seconds.
              </p>
              <button
                className="ats-hero-cta-btn"
                onClick={() => document.getElementById('upload').scrollIntoView({ behavior: 'smooth' })}
              >
                Scan Now <ArrowRight size={18} className="cta-arrow" />
              </button>
            </motion.div>

            <motion.div
              className="ats-hero-visual"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="ats-mockup-card">
                <div className="ats-mockup-header">
                  <div className="ats-mockup-dots"><span /><span /><span /></div>
                  <span className="ats-mockup-title">Analysis Preview</span>
                </div>
                <div className="ats-mockup-body">
                  <div className="ats-mockup-score">
                    <svg viewBox="0 0 100 100" className="ats-mockup-ring">
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#f3f4f6" strokeWidth="8" />
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#7c3aed" strokeWidth="8" strokeDasharray="210 283" strokeLinecap="round" />
                    </svg>
                    <span className="ats-mockup-num">85</span>
                  </div>
                  <div className="ats-mockup-tags">
                    <span className="ats-tag-matched">React</span>
                    <span className="ats-tag-matched">Python</span>
                    <span className="ats-tag-missing">Docker</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </header>

          <div className="ats-features-strip">
            {ATS_FEATURES.map((f, i) => (
              <div key={i} className="ats-feature-chip">
                <div className="ats-feat-icon">{f.icon}</div>
                <div>
                  <h4 className="ats-feat-title">{f.title}</h4>
                  <p className="ats-feat-desc">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <section className="ats-upload-section" id="upload">
            <div className="ats-section-header">
              <h2 className="ats-section-title">Upload <span className="gradient-text">Resume</span></h2>
              <p className="ats-section-desc">Get your compatibility score in seconds</p>
            </div>

            <div className="ats-input-section">
              <div className="ats-card">
                <h4 className="card-title"><FileText size={18} /> Resume File</h4>
                <div
                  className={`drop-zone ${dragActive ? "drop-active" : ""} ${resume ? "has-file" : ""}`}
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" onChange={handleFileChange} hidden />
                  {resume ? (
                    <div className="file-info">
                      <FileText className="file-icon" />
                      <span className="file-name">{resume.name}</span>
                      <button className="remove-file" onClick={(e) => { e.stopPropagation(); removeFile(); }}><X size={14} /></button>
                    </div>
                  ) : (
                    <div className="drop-content">
                      <UploadCloud className="upload-icon" />
                      <p>Click to upload or drag & drop</p>
                      <span className="drop-hint">PDF, DOCX, TXT (Max 5MB)</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="ats-card">
                <h4 className="card-title"><Briefcase size={18} /> Job Description</h4>
                <textarea
                  className="jd-input"
                  placeholder="Paste the job description requirements here..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </div>
            </div>

            {error && <div className="ats-error">{error}</div>}

            {loading ? (
              <div className="smart-loader-wrapper">
                <div className="smart-loader-bar"><div className="smart-loader-fill"></div></div>
                <div className="smart-loader-text">
                  <Bot size={18} className="loader-icon bounce" />
                  <span>{loadingSteps[loadingStep]}</span>
                </div>
              </div>
            ) : (
              <button className="analyze-btn" disabled={!resume || !jobDescription} onClick={handleSubmit}>
                <Bot size={20} /> Deep Scan Match
              </button>
            )}

            {results && (
              <div id="results" className="report-container">
                <div className="report-header">
                  <div className="report-brand"><FileText size={18} /> Deep-Scan Intelligence Report</div>
                  <div className="report-date">Generated on {new Date().toLocaleDateString()}</div>
                </div>

                <div className="report-top-split">
                  <div className="report-verdict-box" style={{ borderTop: `4px solid ${getVerdictDetails(results.verdict.status).color}` }}>
                    <div className="verdict-status">
                      <div style={{ color: getVerdictDetails(results.verdict.status).color }}>{getVerdictDetails(results.verdict.status).icon}</div>
                      <div>
                        <h2>{getVerdictDetails(results.verdict.status).label}</h2>
                        <p>{results.verdict.reason}</p>
                      </div>
                    </div>

                    <div className="report-master-dial">
                      <div className="report-score-circle">
                        <svg viewBox="0 0 120 120">
                          <circle cx="60" cy="60" r="54" className="circle-bg" />
                          <circle
                            cx="60"
                            cy="60"
                            r="54"
                            className="circle-progress"
                            style={{ stroke: getScoreColor(results.ats_score), strokeDashoffset: 339 - (339 * results.ats_score) / 100 }}
                          />
                        </svg>
                        <div className="dial-value" style={{ color: getScoreColor(results.ats_score) }}>{Math.round(results.ats_score)}<span className="pct">%</span></div>
                      </div>
                      <span className="dial-lbl">Overall Match Compatibility</span>
                    </div>
                  </div>

                  <div className="report-metrics-box">
                    <h3 className="metrics-box-title">Multidimensional Breakdown</h3>

                    <div className="metric-row">
                      <div className="metric-info">
                        <span className="metric-name">Skills Match</span>
                        <span className="metric-pct">{results.score_breakdown ? results.score_breakdown.skills_match.toFixed(0) : Math.round(results.fit_score)}/100</span>
                      </div>
                      <div className="metric-bar-bg"><div className="metric-bar-fill" style={{ width: `${results.score_breakdown ? results.score_breakdown.skills_match : results.fit_score}%`, background: '#3b82f6' }}></div></div>
                    </div>

                    <div className="metric-row">
                      <div className="metric-info">
                        <span className="metric-name">Semantic Project Impact</span>
                        <span className="metric-pct">{results.score_breakdown ? results.score_breakdown.project_impact.toFixed(0) : Math.round(results.recruiter_score)}/100</span>
                      </div>
                      <div className="metric-bar-bg"><div className="metric-bar-fill" style={{ width: `${results.score_breakdown ? results.score_breakdown.project_impact : results.recruiter_score}%`, background: '#8b5cf6' }}></div></div>
                    </div>

                    <div className="metric-row">
                      <div className="metric-info">
                        <span className="metric-name">Experience Relevance</span>
                        <span className="metric-pct">{results.score_breakdown ? results.score_breakdown.experience_relevance.toFixed(0) : results.section_score}/100</span>
                      </div>
                      <div className="metric-bar-bg"><div className="metric-bar-fill" style={{ width: `${results.score_breakdown ? results.score_breakdown.experience_relevance : results.section_score}%`, background: '#10b981' }}></div></div>
                    </div>
                  </div>
                </div>

                <div className="report-skills-split">
                  <div className="report-skills-panel matched-panel">
                    <div className="panel-hdr">
                      <h4><CheckCircle2 size={16} /> Discovered Keywords</h4>
                      <span className="panel-cnt">{results.matched_skills?.length || 0}</span>
                    </div>
                    <div className="mini-tags">
                      {results.matched_skills?.map((s, i) => <span key={i} className="m-tag matched">{s}</span>)}
                    </div>
                  </div>

                  <div className="report-skills-panel missing-panel">
                    <div className="panel-hdr">
                      <h4><AlertTriangle size={16} /> Gap Intelligence Analysis</h4>
                      <span className="panel-cnt miss">{results.missing_skills?.length || 0}</span>
                    </div>
                    <div className="gap-list">
                      {results.priority_gaps ? (
                        results.priority_gaps.map((g, i) => (
                          <div key={i} className={`gap-item prio-${g.priority.toLowerCase()}`}>
                            <span className="gap-name">{g.skill}</span>
                            <span className="gap-badge">{g.priority} Priority Gap</span>
                          </div>
                        ))
                      ) : (
                        results.missing_skills?.map((s, i) => (
                          <div key={i} className="gap-item basic">
                            <span className="gap-name">{s}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="ats-modern-container">
          <BackgroundDecorations />
          {/* ... keeping existing V2 structure for dark mode ... */}
          {/* ─── Hero Section ─── */}
          <header className="ats-hero-v2">
            <motion.div
              className="ats-hero-v2-main"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <div className="ats-hero-tag">
                <Sparkles size={14} className="sparkle-icon" /> <span>Next-Gen Analytics</span>
              </div>
              <h1 className="ats-hero-h1">
                Perfect Your Resume For <span className="text-gradient">Every Job.</span>
              </h1>
              <p className="ats-hero-p">
                Beat the bots and land more interviews with our enterprise-grade ATS scanner.
                Get precise keyword analysis and structure validation in seconds.
              </p>
              <div className="ats-hero-actions">
                <button
                  className="btn-primary-v2"
                  onClick={() => document.getElementById('upload').scrollIntoView({ behavior: 'smooth' })}
                >
                  Scan Now <ArrowRight size={18} />
                </button>
                <div className="ats-hero-stats">
                  <div className="hero-stat">
                    <span className="hero-stat-val">98%</span>
                    <span className="hero-stat-lbl">Accuracy</span>
                  </div>
                  <div className="hero-stat">
                    <span className="hero-stat-val">2s</span>
                    <span className="hero-stat-lbl">Scan Time</span>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="ats-hero-preview"
              initial={{ opacity: 0, scale: 0.9, rotateX: 5 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0 }}
              transition={{ delay: 0.3, duration: 1 }}
            >
              <div className="glass-preview-card">
                <div className="preview-header">
                  <div className="preview-dots"><span></span><span></span><span></span></div>
                  <span className="preview-title">Real-time Analysis</span>
                </div>
                <div className="preview-content">
                  <div className="preview-score-box">
                    <div className="preview-score-circle">
                      <span className="preview-score-num">85</span>
                      <span className="preview-score-denom">/100</span>
                    </div>
                    <div className="preview-status">Optimized</div>
                  </div>
                  <div className="preview-keyword-strip">
                    <div className="keyword-chip match">React</div>
                    <div className="keyword-chip match">Python</div>
                    <div className="keyword-chip missing">Docker</div>
                    <div className="keyword-chip match">API</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </header>

          {/* ─── Feature Grid ─── */}
          <div className="ats-feature-v2">
            {ATS_FEATURES.map((f, i) => (
              <motion.div key={i} className="feature-v2-card"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="feature-v2-icon">{f.icon}</div>
                <h4 className="feature-v2-title">{f.title}</h4>
                <p className="feature-v2-desc">{f.desc}</p>
              </motion.div>
            ))}
          </div>

          {/* ─── Input Hub ─── */}
          <section className="ats-input-hub" id="upload">
            <div className="input-hub-grid">
              {/* Resume Upload */}
              <motion.div
                className="glass-card upload-hub"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
              >
                <div className="hub-header">
                  <div className="hub-icon-box"><FileText size={20} /></div>
                  <div className="hub-title-box">
                    <h3>Resume Source</h3>
                    <p>PDF, DOCX, or TXT formats</p>
                  </div>
                </div>

                <div
                  className={`modern-drop-zone ${dragActive ? "active" : ""} ${resume ? "has-file" : ""}`}
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" onChange={handleFileChange} hidden />
                  {resume ? (
                    <div className="hub-file-display">
                      <div className="file-blob">
                        <Paperclip size={24} />
                      </div>
                      <div className="file-meta">
                        <span className="file-name">{resume.name}</span>
                        <span className="file-size">{(resume.size / 1024).toFixed(1)} KB</span>
                      </div>
                      <button className="hub-remove-btn" onClick={(e) => { e.stopPropagation(); removeFile(); }}>
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="hub-empty-state">
                      <div className="upload-anim-box">
                        <UploadCloud size={40} className="float-anim" />
                      </div>
                      <p>Drop file here or <span>browse</span></p>
                    </div>
                  )}
                </div>
              </motion.div>

              {/* JD Input */}
              <motion.div
                className="glass-card jd-hub"
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
              >
                <div className="hub-header">
                  <div className="hub-icon-box"><Briefcase size={20} /></div>
                  <div className="hub-title-box">
                    <h3>Target Role</h3>
                    <p>Paste job description below</p>
                  </div>
                </div>
                <textarea
                  className="modern-textarea"
                  placeholder="What job are you applying for? Paste requirements here..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </motion.div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  className="hub-error-box"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <AlertCircle size={18} /> {error}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="hub-actions">
              {loading ? (
                <div className="smart-loader-wrapper hub-dark">
                  <div className="smart-loader-bar"><div className="smart-loader-fill"></div></div>
                  <div className="smart-loader-text">
                    <Rocket size={18} className="loader-icon bounce" />
                    <span>{loadingSteps[loadingStep]}</span>
                  </div>
                </div>
              ) : (
                <button
                  className="hub-scan-btn"
                  onClick={handleSubmit}
                  disabled={!resume || !jobDescription}
                >
                  <Rocket size={20} /> Deep Scan Resume
                </button>
              )}
            </div>
          </section>

          {/* ─── Result Dashboard ─── */}
          <AnimatePresence>
            {results && (
              <motion.section
                id="results"
                className="ats-dashboard"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <div className="dash-header">
                  <div className="dash-title">
                    <h2>Strategic <span className="text-gradient">Report</span></h2>
                    <p>AI generated analysis for technical compatibility</p>
                  </div>
                  <div className="dash-timestamp">
                    <Calendar size={14} /> Scan ID: #{Math.floor(Math.random() * 900000) + 100000}
                  </div>
                </div>

                {/* Top Banner: Score + Verdict */}
                <div className={`dash-summary-card ${getVerdictDetails(results.verdict.status).class}`}>
                  <div className="summary-main">
                    <div className="summary-verdict">
                      <div className="verdict-icon-v2">{getVerdictDetails(results.verdict.status).icon}</div>
                      <div className="verdict-text-v2">
                        <h3>{getVerdictDetails(results.verdict.status).label}</h3>
                        <p>{results.verdict.reason}</p>
                      </div>
                    </div>
                    <div className="summary-master-score">
                      <div className="master-circle">
                        <svg viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="45" className="track" />
                          <motion.circle
                            cx="50" cy="50" r="45"
                            className="progress"
                            initial={{ strokeDashoffset: 283 }}
                            animate={{ strokeDashoffset: 283 - (283 * results.ats_score) / 100 }}
                            transition={{ duration: 1.5, ease: "easeOut" }}
                            style={{ stroke: getScoreColor(results.ats_score) }}
                          />
                        </svg>
                        <div className="count-box">
                          <span className="count">{Math.round(results.ats_score)}</span>
                          <span className="label">ATS Score</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="summary-metrics-row">
                    <div className="metric-v2">
                      <span className="m-val">{results.score_breakdown ? results.score_breakdown.skills_match.toFixed(0) : Math.round(results.fit_score)}%</span>
                      <span className="m-lbl">Skills Match</span>
                    </div>
                    <div className="metric-divider"></div>
                    <div className="metric-v2">
                      <span className="m-val">{results.score_breakdown ? results.score_breakdown.project_impact.toFixed(0) : Math.round(results.recruiter_score)}%</span>
                      <span className="m-lbl">Project Impact</span>
                    </div>
                    <div className="metric-divider"></div>
                    <div className="metric-v2">
                      <span className="m-val">{results.score_breakdown ? results.score_breakdown.experience_relevance.toFixed(0) : results.section_score}%</span>
                      <span className="m-lbl">Exp Relevance</span>
                    </div>
                  </div>
                </div>

                <div className="dash-main-grid">
                  {/* Insights Panel */}
                  <div className="dash-column left">
                    {/* Experience Stats */}
                    <div className="glass-card results-mini-card">
                      <h4 className="card-sub-title"><User size={16} /> Candidate Profile</h4>
                      <div className="profile-stats">
                        <div className="p-stat">
                          <span className="p-lbl">Role Tier</span>
                          <span className="p-val">{results.role_level}</span>
                        </div>
                        <div className="p-stat">
                          <span className="p-lbl">Experience</span>
                          <span className="p-val">{results.resume_years} / {results.jd_years_required} Yrs</span>
                        </div>
                        <div className="p-stat">
                          <span className="p-lbl">Education</span>
                          <span className="p-val">{results.education_level}</span>
                        </div>
                      </div>
                    </div>

                    {/* Skills Cloud */}
                    <div className="glass-card skills-dashboard">
                      <div className="skills-v2-header">
                        <h4 className="card-sub-title"><Search size={16} /> Semantic Gap</h4>
                        <div className="skill-count-chip">
                          {results.matched_skills?.length || 0} Matched • {results.missing_skills?.length || 0} Gaps
                        </div>
                      </div>

                      <div className="skills-scroll-area">
                        <div className="skill-group-v2">
                          <label className="green-label"><CheckCircle2 size={12} /> Keywords Found</label>
                          <div className="cloud-v2">
                            {results.matched_skills?.map((s, i) => (
                              <span key={i} className="v2-tag found">{s}</span>
                            ))}
                          </div>
                        </div>

                        <div className="skill-group-v2">
                          <label className="red-label"><AlertCircle size={12} /> Priority Gaps</label>
                          <div className="cloud-v2">
                            {results.priority_gaps ? (
                              results.priority_gaps.map((g, i) => (
                                <span key={i} className={`v2-tag missing gap-priority-${g.priority.toLowerCase()}`}>
                                  {g.skill} <span className="prio-lbl">({g.priority})</span>
                                </span>
                              ))
                            ) : (
                              results.missing_skills?.map((s, i) => (
                                <span key={i} className="v2-tag missing">{s}</span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Suggestions Panel */}
                  <div className="dash-column right">
                    <div className="glass-card recommendations-panel">
                      <div className="rec-header">
                        <h4 className="card-sub-title"><Lightbulb size={18} /> Strategic Improvements</h4>
                        <span className="rec-count">{results.suggestions?.length || 0} Items</span>
                      </div>

                      <div className="rec-list">
                        {results.suggestions?.map((tip, i) => (
                          <motion.div
                            key={i}
                            className={`rec-item priority-${tip.priority}`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.1 }}
                          >
                            <div className="item-head">
                              <div className="item-prio-badge">{tip.priority}</div>
                              <span className="item-cat">{tip.category}</span>
                            </div>
                            <p className="item-msg">{tip.message}</p>
                            {tip.impact && (
                              <div className="item-impact">
                                <strong>Expected Impact:</strong> {tip.impact}
                              </div>
                            )}
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      )}
      <Footer />
    </>
  );
};

export default ATSAnalyzer;
