import { Link } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import HeroParticles from "../../components/HeroParticles/HeroParticles";
import Scene3D from "../../components/Scene3D/Scene3D";
import "./Home.css";
import heroImg from "../../assets/images/current-hero.png";

// ─── Animated counter hook ───
const useCounter = (end, duration = 2000) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = end / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [end, duration]);
  return count;
};

// ─── Rotating text hook ───
const ROTATING_WORDS = ["Powered by AI", "Driven by AI", "Optimized by AI"];

const useRotatingText = (words, interval = 3000) => {
  const [index, setIndex] = useState(0);
  const [animClass, setAnimClass] = useState("text-enter");

  useEffect(() => {
    const timer = setInterval(() => {
      setAnimClass("text-exit");
      setTimeout(() => {
        setIndex((prev) => (prev + 1) % words.length);
        setAnimClass("text-enter");
      }, 350);
    }, interval);
    return () => clearInterval(timer);
  }, [words, interval]);

  return { word: words[index], animClass };
};

// ─── Trusted-by logo list ───
const TRUST_LOGOS = [
  { name: "Google", logo: "https://logo.clearbit.com/google.com" },
  { name: "Microsoft", logo: "https://logo.clearbit.com/microsoft.com" },
  { name: "Amazon", logo: "https://logo.clearbit.com/amazon.com" },
  { name: "Meta", logo: "https://logo.clearbit.com/meta.com" },
  { name: "Apple", logo: "https://logo.clearbit.com/apple.com" },
  { name: "Netflix", logo: "https://logo.clearbit.com/netflix.com" },
  { name: "Spotify", logo: "https://logo.clearbit.com/spotify.com" },
  { name: "Adobe", logo: "https://logo.clearbit.com/adobe.com" },
];

// ─── Features list ───
const FEATURES = [
  {
    icon: "🎯",
    title: "AI Mock Interviews",
    desc: "Practice with AI-generated questions tailored to your target role. Get real-time facial emotion & confidence analysis.",
    link: "/interview",
    linkText: "Start Interview →",
    color: "#7c3aed",
  },
  {
    icon: "📄",
    title: "ATS Resume Analyzer",
    desc: "Upload your resume and get instant ATS compatibility scores, skill-gap analysis, and smart improvement suggestions.",
    link: "/ats",
    linkText: "Analyze Resume →",
    color: "#3b82f6",
  },
  {
    icon: "📈",
    title: "Career Insights",
    desc: "Track your interview performance over time. Identify strengths, weaknesses, and areas for growth with detailed analytics.",
    link: "/ats",
    linkText: "View Insights →",
    color: "#10b981",
  },
];

// ─── How It Works steps ───
const STEPS = [
  { num: "01", title: "Choose Your Path", desc: "Select AI mock interview or ATS resume analysis to begin your career prep.", icon: "🧭" },
  { num: "02", title: "AI Does the Heavy Lifting", desc: "Our AI analyzes your responses, facial expressions, resume keywords, and skill gaps in real time.", icon: "🤖" },
  { num: "03", title: "Get Actionable Results", desc: "Receive detailed scores, personalized feedback, and improvement tips to land your dream job.", icon: "🚀" },
];

const Home = () => {
  const usersCount = useCounter(12000, 2200);
  const interviewsCount = useCounter(5400, 2000);
  const accuracyCount = useCounter(97, 1800);

  const { word: rotatingWord, animClass } = useRotatingText(ROTATING_WORDS, 3000);

  // ─── Magnetic hover on primary button ───
  const btnRef = useRef(null);
  const [magnetStyle, setMagnetStyle] = useState({});

  const handleMagnetMove = useCallback((e) => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    setMagnetStyle({
      transform: `translate(${dx * 0.25}px, ${dy * 0.25}px)`,
    });
  }, []);

  const handleMagnetLeave = useCallback(() => {
    setMagnetStyle({ transform: "translate(0, 0)" });
  }, []);

  // ─── Scroll parallax (--scroll-y CSS variable) ───
  useEffect(() => {
    const handleScroll = () => {
      document.documentElement.style.setProperty("--scroll-y", window.scrollY);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ─── Scroll reveal (IntersectionObserver) ───
  useEffect(() => {
    const reveals = document.querySelectorAll(".scroll-reveal");
    if (!reveals.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    reveals.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Navbar />
      <section className="hero-page">
        {/* 3D Background Scene */}
        <Scene3D />

        {/* Particle Canvas */}
        <HeroParticles />

        {/* Grid pattern background (panning via CSS) */}
        <div className="hero-grid-bg" />

        <div className="hero-content">
          <div className="hero">
            {/* Announcement banner */}
            <div className="hero-announcement">
              <span className="announcement-dot" />
              <span>New: AI Mock Interviews are live!</span>
              <span className="announcement-arrow">→</span>
            </div>

            {/* Top badges */}
            <div className="hero-badges">
              <span className="badge badge-yellow">
                <span className="badge-icon">⚡</span> Interview
              </span>
              <span className="badge badge-purple">
                <span className="badge-icon">📊</span> Analysis
              </span>
              <span className="badge badge-blue">
                <span className="badge-icon">🎯</span> Get Result
              </span>
            </div>

            {/* Heading with typewriter effect */}
            <h1 className="hero-title">
              Your Career,<br />
              <span className="gradient-text-wrapper">
                <span className={`gradient-text ${animClass}`} key={rotatingWord}>
                  {rotatingWord}
                </span>
              </span>
            </h1>

            {/* Subtitle */}
            <p className="hero-subtitle">
              Supercharge your job search with AI-powered mock interviews,
              resume analysis, and career insights — all in one platform.
            </p>

            {/* CTA buttons with magnetic hover */}
            <div className="hero-actions">
              <Link to="/ats" className="primary-btn-link">
                <button
                  ref={btnRef}
                  className="primary-btn"
                  style={magnetStyle}
                  onMouseMove={handleMagnetMove}
                  onMouseLeave={handleMagnetLeave}
                >
                  Get Started Free
                  <span className="btn-arrow">→</span>
                </button>
              </Link>
              <button className="secondary-btn">
                <span className="play-icon">▶</span>
                Watch Demo
              </button>
            </div>

            {/* Stats row */}
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="stat-number">{usersCount.toLocaleString()}+</span>
                <span className="stat-label">Active Users</span>
              </div>
              <div className="hero-stat-divider" />
              <div className="hero-stat">
                <span className="stat-number">{interviewsCount.toLocaleString()}+</span>
                <span className="stat-label">Interviews Done</span>
              </div>
              <div className="hero-stat-divider" />
              <div className="hero-stat">
                <span className="stat-number">{accuracyCount}%</span>
                <span className="stat-label">ATS Accuracy</span>
              </div>
            </div>
          </div>

          {/* Hero image with decorative elements */}
          <div className="hero-visual">
            {/* Animated rotating ring */}
            <div className="hero-ring hero-ring-1" />
            <div className="hero-ring hero-ring-2" />

            {/* Pulsing glow behind image */}
            <div className="hero-glow-pulse" />

            {/* Sparkle dots */}
            <div className="hero-sparkle hero-sparkle-1" />
            <div className="hero-sparkle hero-sparkle-2" />
            <div className="hero-sparkle hero-sparkle-3" />
            <div className="hero-sparkle hero-sparkle-4" />
            <div className="hero-sparkle hero-sparkle-5" />

            <div className="hero-img-wrapper">
              <img src={heroImg} alt="HireIQ Platform Preview" className="hero-main-img" />
              {/* Floating feature cards */}
              <div className="float-card float-card-1">
                <span className="float-card-icon">✅</span>
                <div>
                  <span className="float-card-title">Resume Matched</span>
                  <span className="float-card-desc">ATS Score: 92%</span>
                </div>
              </div>
              <div className="float-card float-card-2">
                <span className="float-card-icon">🤖</span>
                <div>
                  <span className="float-card-title">AI Interview</span>
                  <span className="float-card-desc">Next: 2:30 PM</span>
                </div>
              </div>
              <div className="float-card float-card-3" id="skill-card">
                <span className="float-card-icon">📈</span>
                <div>
                  <span className="float-card-title">Skills Gap</span>
                  <span className="float-card-desc">3 areas found</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trusted by — Company logos marquee */}
        <div className="trust-section">
          <p className="trust-label">Trusted by professionals from</p>
          <div className="trust-marquee">
            <div className="trust-marquee-track">
              {[...TRUST_LOGOS, ...TRUST_LOGOS].map((company, i) => (
                <div className="trust-logo-item" key={`${company.name}-${i}`} title={company.name}>
                  <img src={company.logo} alt={company.name} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Scroll indicator — bottom right */}
        <div className="hero-scroll-indicator">
          <div className="scroll-mouse">
            <div className="scroll-dot" />
          </div>
          <span className="scroll-text">Scroll</span>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          WHAT WE OFFER — Features Section
      ═══════════════════════════════════════ */}
      <section className="home-features-section">
        <Scene3D />
        <div className="home-section-inner">
          <div className="home-section-header scroll-reveal">
            <span className="home-section-badge">✨ What We Offer</span>
            <h2 className="home-section-title">
              Everything You Need to <span className="home-gradient-text">Ace Your Career</span>
            </h2>
            <p className="home-section-desc">
              Powerful AI tools designed to give you the edge in interviews and job applications.
            </p>
          </div>

          <div className="home-features-grid">
            {FEATURES.map((f, i) => (
              <div
                className="home-feature-card scroll-reveal"
                key={f.title}
                style={{ transitionDelay: `${i * 0.12}s`, "--accent": f.color }}
              >
                <div className="home-feature-icon-wrap">
                  <span className="home-feature-icon">{f.icon}</span>
                </div>
                <h3 className="home-feature-title">{f.title}</h3>
                <p className="home-feature-desc">{f.desc}</p>
                <Link to={f.link} className="home-feature-link">{f.linkText}</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          HOW IT WORKS — Steps Section
      ═══════════════════════════════════════ */}
      <section className="home-steps-section">
        <div className="home-section-inner">
          <div className="home-section-header scroll-reveal">
            <span className="home-section-badge">🔄 How It Works</span>
            <h2 className="home-section-title">
              Three Simple <span className="home-gradient-text">Steps</span>
            </h2>
            <p className="home-section-desc">
              From choosing your path to getting AI-powered results — it's effortless.
            </p>
          </div>

          <div className="home-steps-grid">
            {STEPS.map((s, i) => (
              <div
                className="home-step-card scroll-reveal"
                key={s.num}
                style={{ transitionDelay: `${i * 0.15}s` }}
              >
                <div className="home-step-num">{s.num}</div>
                <span className="home-step-icon">{s.icon}</span>
                <h3 className="home-step-title">{s.title}</h3>
                <p className="home-step-desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
};

export default Home;
