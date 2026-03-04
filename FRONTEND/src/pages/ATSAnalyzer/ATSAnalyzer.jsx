import { useState, useRef } from "react";
import { motion } from "framer-motion";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import Scene3D from "../../components/Scene3D/Scene3D";
import "./ATSAnalyzer.css";

const ATS_FEATURES = [
  { icon: "🎯", title: "ATS Score", desc: "Know your resume's compatibility score" },
  { icon: "🔍", title: "Skill Gap Analysis", desc: "Find missing keywords & skills" },
  { icon: "📊", title: "Detailed Breakdown", desc: "Section-by-section quality metrics" },
  { icon: "💡", title: "Smart Suggestions", desc: "AI-generated improvement tips" },
];

const ATSAnalyzer = () => {
  const [resume, setResume] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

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
      setError("Could not connect to backend. Make sure the Flask server is running.");
    } finally {
      setLoading(false);
    }
  };

  // ------- HELPERS -------
  const getScoreColor = (score) => {
    if (score >= 75) return "#22c55e";
    if (score >= 50) return "#eab308";
    if (score >= 30) return "#f97316";
    return "#ef4444";
  };

  const getScoreLabel = (score) => {
    if (score >= 75) return "Excellent";
    if (score >= 50) return "Good";
    if (score >= 30) return "Fair";
    return "Needs Work";
  };

  const getVerdictStyle = (status) => {
    const styles = {
      strong_match: { bg: "#f0fdf4", color: "#16a34a", icon: "🎯", border: "#22c55e" },
      good_match: { bg: "#eff6ff", color: "#2563eb", icon: "✅", border: "#3b82f6" },
      possible_fit: { bg: "#fefce8", color: "#ca8a04", icon: "🔍", border: "#eab308" },
      weak_match: { bg: "#fef2f2", color: "#dc2626", icon: "⚠️", border: "#ef4444" },
      rejected: { bg: "#fef2f2", color: "#dc2626", icon: "❌", border: "#ef4444" },
    };
    return styles[status] || styles.weak_match;
  };

  // Letter animation
  const letterVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: (i) => ({
      opacity: 1, y: 0,
      transition: { delay: i * 0.035, duration: 0.45, ease: "easeOut" },
    }),
  };

  const heroText = "ATS Resume Analyzer";

  return (
    <>
      <Navbar />
      <div className="ats-page">
        <Scene3D />

        {/* ═══════════════════════════════════════
            HERO SECTION
        ═══════════════════════════════════════ */}
        <section className="ats-hero">
          <motion.div
            className="ats-hero-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7 }}
          >
            <div className="ats-badges">
              <motion.span className="badge badge-purple"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
              >✨ ATS Analyzer</motion.span>
              <motion.span className="badge badge-blue"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
              >🤖 AI-Powered</motion.span>
            </div>

            <h1 className="ats-hero-title">
              {heroText.split("").map((char, i) => (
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

            <motion.p className="ats-hero-subtitle"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              Upload your resume and paste a job description to get an instant AI-powered
              analysis with actionable improvement suggestions.
            </motion.p>

            <motion.a href="#upload" className="ats-hero-cta-btn"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1, duration: 0.4 }}
            >
              <span>Start Analyzing</span>
              <span className="cta-arrow">→</span>
            </motion.a>
          </motion.div>

          {/* Hero right — floating 3D card mockup */}
          <motion.div
            className="ats-hero-visual"
            initial={{ opacity: 0, x: 30, rotateY: -10 }}
            animate={{ opacity: 1, x: 0, rotateY: 0 }}
            transition={{ delay: 0.5, duration: 0.9, ease: "easeOut" }}
          >
            <div className="ats-mockup-card">
              <div className="ats-mockup-header">
                <div className="ats-mockup-dots"><span></span><span></span><span></span></div>
                <span className="ats-mockup-title">ATS Report</span>
              </div>
              <div className="ats-mockup-body">
                <div className="ats-mockup-score">
                  <svg viewBox="0 0 100 100" className="ats-mockup-ring">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="#f3f4f6" strokeWidth="6" />
                    <circle cx="50" cy="50" r="40" fill="none" stroke="url(#gradient)" strokeWidth="6"
                      strokeLinecap="round" strokeDasharray="251.2" strokeDashoffset="50"
                      style={{ transform: "rotate(-90deg)", transformOrigin: "center" }} />
                    <defs><linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#7c3aed" />
                      <stop offset="100%" stopColor="#22c55e" />
                    </linearGradient></defs>
                  </svg>
                  <span className="ats-mockup-num">82</span>
                </div>
                <div className="ats-mockup-tags">
                  <span className="ats-tag-matched">✅ React</span>
                  <span className="ats-tag-matched">✅ Node.js</span>
                  <span className="ats-tag-missing">❌ Docker</span>
                  <span className="ats-tag-matched">✅ Python</span>
                  <span className="ats-tag-missing">❌ AWS</span>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ─── FEATURES STRIP ─── */}
        <section className="ats-features-strip">
          {ATS_FEATURES.map((f, i) => (
            <motion.div key={f.title} className="ats-feature-chip"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <span className="ats-feat-icon">{f.icon}</span>
              <div>
                <h4 className="ats-feat-title">{f.title}</h4>
                <p className="ats-feat-desc">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </section>

        {/* ═══════════════════════════════════════
            INPUT SECTION
        ═══════════════════════════════════════ */}
        <section className="ats-upload-section" id="upload">
          <motion.div className="ats-section-header"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="ats-section-title">
              Upload & <span className="gradient-text">Analyze</span>
            </h2>
            <p className="ats-section-desc">Provide your resume and target job description</p>
          </motion.div>

          <div className="ats-input-section">
            <motion.div className="ats-card"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <h3 className="card-title">📄 Upload Resume</h3>
              <div
                className={`drop-zone ${dragActive ? "drop-active" : ""} ${resume ? "has-file" : ""}`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={handleFileChange}
                  hidden
                />
                {resume ? (
                  <div className="file-info">
                    <span className="file-icon">📎</span>
                    <span className="file-name">{resume.name}</span>
                    <button className="remove-file" onClick={(e) => { e.stopPropagation(); removeFile(); }}>✕</button>
                  </div>
                ) : (
                  <div className="drop-content">
                    <span className="upload-icon">⬆️</span>
                    <p>Drag & drop your resume here</p>
                    <span className="drop-hint">or click to browse • PDF, DOCX, TXT</span>
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div className="ats-card"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.15 }}
            >
              <h3 className="card-title">💼 Job Description</h3>
              <textarea
                className="jd-input"
                placeholder="Paste the full job description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={8}
              />
            </motion.div>
          </div>

          {/* ERROR */}
          {error && <div className="ats-error">{error}</div>}

          {/* SUBMIT */}
          <motion.button
            className={`analyze-btn ${loading ? "loading" : ""}`}
            onClick={handleSubmit}
            disabled={loading}
            whileHover={{ scale: 1.03, y: -3 }}
            whileTap={{ scale: 0.98 }}
          >
            {loading ? (
              <><span className="spinner"></span> Analyzing...</>
            ) : (
              "🚀 Analyze Resume"
            )}
          </motion.button>
        </section>

        {/* ============ RESULTS ============ */}
        {results && (
          <div className="results-section">

            {/* VERDICT + MAIN SCORE */}
            <div
              className="verdict-card"
              style={{
                background: getVerdictStyle(results.verdict.status).bg,
                borderColor: getVerdictStyle(results.verdict.status).border,
              }}
            >
              <div className="verdict-top">
                <span className="verdict-icon">{getVerdictStyle(results.verdict.status).icon}</span>
                <div>
                  <h2 className="verdict-label" style={{ color: getVerdictStyle(results.verdict.status).color }}>
                    {results.verdict.label}
                  </h2>
                  <p className="verdict-reason">{results.verdict.reason}</p>
                </div>
              </div>

              {/* Inline scores row */}
              <div className="scores-inline">
                {[
                  { label: "ATS Score", value: results.ats_score },
                  { label: "Fit Score", value: results.fit_score },
                  { label: "Recruiter", value: results.recruiter_score },
                ].map((s, i) => (
                  <div className="score-inline" key={i}>
                    <div className="score-circle-sm" style={{ "--sc": getScoreColor(s.value) }}>
                      <svg viewBox="0 0 80 80">
                        <circle cx="40" cy="40" r="34" className="ring-bg" />
                        <circle
                          cx="40" cy="40" r="34"
                          className="ring-progress"
                          style={{ strokeDashoffset: 213.6 - (213.6 * Math.min(s.value, 100)) / 100 }}
                        />
                      </svg>
                      <span className="score-num">{Math.round(s.value)}</span>
                    </div>
                    <span className="score-inline-label">{s.label}</span>
                    <span className="score-inline-tag" style={{ color: getScoreColor(s.value) }}>
                      {getScoreLabel(s.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* QUICK STATS */}
            <div className="quick-stats">
              <div className="stat-chip">
                <span className="stat-chip-icon">👤</span>
                <span className="stat-chip-label">Role</span>
                <span className="stat-chip-value">{results.role_level}</span>
              </div>
              <div className="stat-chip">
                <span className="stat-chip-icon">📅</span>
                <span className="stat-chip-label">Experience</span>
                <span className="stat-chip-value">{results.resume_years} / {results.jd_years_required} yrs</span>
              </div>
              <div className="stat-chip">
                <span className="stat-chip-icon">🎓</span>
                <span className="stat-chip-label">Education</span>
                <span className="stat-chip-value">{results.education_level}</span>
              </div>
              <div className="stat-chip">
                <span className="stat-chip-icon">📊</span>
                <span className="stat-chip-label">JD Match</span>
                <span className="stat-chip-value">{Math.round(results.jd_match_percentage)}%</span>
              </div>
              <div className="stat-chip">
                <span className="stat-chip-icon">📂</span>
                <span className="stat-chip-label">Structure</span>
                <span className="stat-chip-value">{results.section_score}/100</span>
              </div>
            </div>

            {/* SKILLS — MATCHED & MISSING */}
            <div className="skills-row">
              <div className="ats-card skills-card">
                <h3 className="card-title">✅ Matched Skills <span className="skill-count">{results.matched_skills?.length || 0}</span></h3>
                <div className="skill-tags">
                  {results.matched_skills?.map((s, i) => (
                    <span key={i} className="skill-tag matched">{s}</span>
                  ))}
                  {(!results.matched_skills || results.matched_skills.length === 0) && (
                    <p className="no-skills">No matching skills found</p>
                  )}
                </div>
              </div>
              <div className="ats-card skills-card">
                <h3 className="card-title">❌ Missing Skills <span className="skill-count miss">{results.missing_skills?.length || 0}</span></h3>
                <div className="skill-tags">
                  {results.missing_skills?.map((s, i) => (
                    <span key={i} className="skill-tag missing">{s}</span>
                  ))}
                  {(!results.missing_skills || results.missing_skills.length === 0) && (
                    <p className="no-skills">No gaps — great match!</p>
                  )}
                </div>
              </div>
            </div>

            {/* SUGGESTIONS */}
            {results.suggestions && results.suggestions.length > 0 && (
              <div className="ats-card">
                <h3 className="card-title">💡 How to Improve</h3>
                <div className="suggestions-list">
                  {results.suggestions.map((tip, i) => (
                    <div key={i} className={`suggestion-item priority-${tip.priority}`}>
                      <div className="sug-header">
                        <span className={`priority-dot ${tip.priority}`} />
                        <span className="sug-category">{tip.category}</span>
                      </div>
                      <p className="sug-message">{tip.message}</p>
                      {tip.impact && <p className="sug-impact">💡 {tip.impact}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
      <Footer />
    </>
  );
};

export default ATSAnalyzer;
