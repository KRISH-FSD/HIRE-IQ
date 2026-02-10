import { useState, useRef } from "react";
import Navbar from "../../components/Navbar/Navbar";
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
      const res = await fetch("http://127.0.0.1:5000/api/ats-check", {
        method: "POST",
        body: formData,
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

  // ------- HELPER: Score Color -------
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
    return "Low";
  };

  // ------- HELPER: Verdict Badge -------
  const getVerdictStyle = (status) => {
    const styles = {
      strong_match: { bg: "#dcfce7", color: "#166534", icon: "🎯" },
      good_match: { bg: "#dbeafe", color: "#1e40af", icon: "✅" },
      possible_fit: { bg: "#fef9c3", color: "#854d0e", icon: "🔍" },
      weak_match: { bg: "#fee2e2", color: "#991b1b", icon: "⚠️" },
      rejected: { bg: "#fee2e2", color: "#991b1b", icon: "❌" },
    };
    return styles[status] || styles.weak_match;
  };

  return (
    <>
      <Navbar />
      <div className="ats-page">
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
            Upload your resume and paste a job description to get an instant AI-powered ATS analysis
            with skill gap insights and improvement suggestions.
          </p>
        </div>

        {/* INPUT SECTION */}
        <div className="ats-input-section">
          {/* FILE UPLOAD */}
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

          {/* JD INPUT */}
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

            {/* VERDICT BANNER */}
            <div
              className="verdict-banner"
              style={{
                background: getVerdictStyle(results.verdict.status).bg,
                color: getVerdictStyle(results.verdict.status).color,
              }}
            >
              <span className="verdict-icon">{getVerdictStyle(results.verdict.status).icon}</span>
              <div>
                <h2 className="verdict-label">{results.verdict.label}</h2>
                <p className="verdict-reason">{results.verdict.reason}</p>
              </div>
              <span className="verdict-confidence">Confidence: {results.verdict.confidence}</span>
            </div>

            {/* SCORE CARDS */}
            <div className="score-grid">
              {[
                { label: "ATS Score", value: results.ats_score, desc: "Keyword & skill match" },
                { label: "Fit Score", value: results.fit_score, desc: "Overall role fitness" },
                { label: "Recruiter Score", value: results.recruiter_score, desc: "Recruiter perspective" },
                { label: "JD Match", value: results.jd_match_percentage, desc: "Content similarity" },
              ].map((s, i) => (
                <div className="score-card" key={i}>
                  <div className="score-ring" style={{ "--score-color": getScoreColor(s.value) }}>
                    <svg viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" className="ring-bg" />
                      <circle
                        cx="50" cy="50" r="42"
                        className="ring-progress"
                        style={{ strokeDashoffset: 264 - (264 * Math.min(s.value, 100)) / 100 }}
                      />
                    </svg>
                    <span className="score-value">{Math.round(s.value)}</span>
                  </div>
                  <h4 className="score-label">{s.label}</h4>
                  <p className="score-desc">{s.desc}</p>
                  <span className="score-tag" style={{ color: getScoreColor(s.value) }}>
                    {getScoreLabel(s.value)}
                  </span>
                </div>
              ))}
            </div>

            {/* INFO CARDS ROW }
            <div className="info-row">
              <div className="info-card">
                <span className="info-icon">👤</span>
                <div>
                  <p className="info-label">Role Level</p>
                  <p className="info-value">{results.role_level}</p>
                </div>
              </div>
              <div className="info-card">
                <span className="info-icon">📅</span>
                <div>
                  <p className="info-label">Experience</p>
                  <p className="info-value">{results.resume_years} yr (need {results.jd_years_required})</p>
                </div>
              </div>
              <div className="info-card">
                <span className="info-icon">🎓</span>
                <div>
                  <p className="info-label">Education</p>
                  <p className="info-value">{results.education_level}</p>
                </div>
              </div>
              <div className="info-card">
                <span className="info-icon">📜</span>
                <div>
                  <p className="info-label">Certifications</p>
                  <p className="info-value">{results.certifications?.length || 0} found</p>
                </div>
              </div>
              <div className="info-card">
                <span className="info-icon">📂</span>
                <div>
                  <p className="info-label">Resume Structure</p>
                  <p className="info-value">{results.section_score}/100</p>
                </div>
              </div>
            </div>

            {/* SKILLS SECTION }
            <div className="skills-section">
              <div className="ats-card skills-card">
                <h3 className="card-title">✅ Matched Skills ({results.matched_skills?.length || 0})</h3>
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
                <h3 className="card-title">❌ Missing Skills ({results.missing_skills?.length || 0})</h3>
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

            {/* CATEGORY BREAKDOWN }
            {results.category_breakdown && Object.keys(results.category_breakdown).length > 0 && (
              <div className="ats-card">
                <h3 className="card-title">📊 Category Breakdown</h3>
                <div className="category-grid">
                  {Object.entries(results.category_breakdown).map(([cat, detail], i) => (
                    <div className="category-item" key={i}>
                      <div className="cat-header">
                        <span className="cat-name">{cat.replace(/_/g, " ")}</span>
                        <span className="cat-pct" style={{ color: getScoreColor(detail.match_ratio) }}>
                          {detail.match_ratio}%
                        </span>
                      </div>
                      <div className="cat-bar-bg">
                        <div
                          className="cat-bar-fill"
                          style={{
                            width: `${Math.min(detail.match_ratio, 100)}%`,
                            background: getScoreColor(detail.match_ratio),
                          }}
                        />
                      </div>
                      <div className="cat-skills">
                        {detail.matched?.map((s, j) => (
                          <span key={j} className="skill-tag matched small">{s}</span>
                        ))}
                        {detail.missing?.map((s, j) => (
                          <span key={j} className="skill-tag missing small">{s}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PENALTIES & BONUSES }
            {(Object.keys(results.penalties || {}).length > 0 || Object.keys(results.bonuses || {}).length > 0) && (
              <div className="adjustments-row">
                {Object.keys(results.penalties || {}).length > 0 && (
                  <div className="ats-card adj-card">
                    <h3 className="card-title">⚠️ Penalties</h3>
                    {Object.entries(results.penalties).map(([k, v], i) => (
                      <div key={i} className="adj-item penalty">
                        <span>{k.replace(/_/g, " ")}</span>
                        <span>-{v} pts</span>
                      </div>
                    ))}
                  </div>
                )}
                {Object.keys(results.bonuses || {}).length > 0 && (
                  <div className="ats-card adj-card">
                    <h3 className="card-title">🌟 Bonuses</h3>
                    {Object.entries(results.bonuses).map(([k, v], i) => (
                      <div key={i} className="adj-item bonus">
                        <span>{k.replace(/_/g, " ")}</span>
                        <span>+{v} pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SUGGESTIONS }
            {results.suggestions && results.suggestions.length > 0 && (
              <div className="ats-card">
                <h3 className="card-title">💡 Improvement Suggestions</h3>
                <div className="suggestions-list">
                  {results.suggestions.map((tip, i) => (
                    <div key={i} className={`suggestion-item priority-${tip.priority}`}>
                      <div className="sug-header">
                        <span className={`priority-badge ${tip.priority}`}>{tip.priority}</span>
                        <span className="sug-category">{tip.category}</span>
                      </div>
                      <p className="sug-message">{tip.message}</p>
                      {tip.impact && <p className="sug-impact">💡 {tip.impact}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )*/}

          </div>
        )}
      </div>
    </>
  );
};

export default ATSAnalyzer;
