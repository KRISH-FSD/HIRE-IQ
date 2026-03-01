import { useState, useRef } from "react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "./ATSAnalyzer.css";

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

  return (
    <>
      <Navbar />
      <div className="ats-page">
        <div className="ats-grid-bg"></div>
        <div className="ats-glow ats-glow-1"></div>
        <div className="ats-glow ats-glow-2"></div>

        {/* HEADER */}
        <div className="ats-header">
          <div className="ats-badges">
            <span className="badge badge-purple">ATS Analyzer</span>
            <span className="badge badge-blue">AI-Powered</span>
          </div>
          <h1 className="ats-title">
            Resume <span className="gradient-text">ATS Score</span> Checker
          </h1>
          <p className="ats-subtitle">
            Upload your resume and paste a job description to get an instant AI-powered
            analysis with actionable improvement suggestions.
          </p>
        </div>

        {/* INPUT SECTION */}
        <div className="ats-input-section">
          <div className="ats-card">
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
          </div>

          <div className="ats-card">
            <h3 className="card-title">💼 Job Description</h3>
            <textarea
              className="jd-input"
              placeholder="Paste the full job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={8}
            />
          </div>
        </div>

        {/* ERROR */}
        {error && <div className="ats-error">{error}</div>}

        {/* SUBMIT */}
        <button
          className={`analyze-btn ${loading ? "loading" : ""}`}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <><span className="spinner"></span> Analyzing...</>
          ) : (
            "🚀 Analyze Resume"
          )}
        </button>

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
