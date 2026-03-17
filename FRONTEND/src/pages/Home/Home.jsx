import { Link } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowRight, Target, FileText, BarChart3, 
  Map, Bot, Rocket, Sparkles, MousePointer2 
} from "lucide-react";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import KeyboardScroll from "../../components/KeyboardScroll";
import BackgroundDecorations from "../../components/BackgroundDecorations/BackgroundDecorations";
import "./Home.css";

// Company logos
import amazonLogo from "../../assets/images/companies/amazon.png";
import appleLogo from "../../assets/images/companies/apple.png";
import ctsLogo from "../../assets/images/companies/cts.png";
import deloitteLogo from "../../assets/images/companies/delloite.png";
import flipkartLogo from "../../assets/images/companies/flipkart.png";
import tcsLogo from "../../assets/images/companies/tcs.png";
import zohoLogo from "../../assets/images/companies/zoho.png";

/* ── Rotating tagline ── */
const TAGLINES = ["Powered by AI", "Driven by Intelligence", "Optimized for You"];

/* ── Data ── */
const LOGOS = [
  { name: "Amazon", logo: amazonLogo },
  { name: "Apple", logo: appleLogo },
  { name: "Cognizant", logo: ctsLogo },
  { name: "Deloitte", logo: deloitteLogo },
  { name: "Flipkart", logo: flipkartLogo },
  { name: "TCS", logo: tcsLogo },
  { name: "Zoho", logo: zohoLogo },
];

const FEATURES = [
  {
    icon: <Target size={28} />,
    title: "AI Mock Interviews",
    desc: "Practice with role-specific AI questions. Get real-time facial emotion & confidence analysis to sharpen your performance.",
    link: "/interview",
    cta: "Start Practicing",
    accent: "#8b5cf6",
    accentLight: "rgba(139,92,246,.08)",
  },
  {
    icon: <FileText size={28} />,
    title: "ATS Resume Analyzer",
    desc: "Instantly score your resume for ATS compatibility. Get skill-gap analysis and smart improvement suggestions.",
    link: "/ats",
    cta: "Analyze Resume",
    accent: "#3b82f6",
    accentLight: "rgba(59,130,246,.08)",
  },
  {
    icon: <BarChart3 size={28} />,
    title: "Career Insights",
    desc: "Track your interview performance over time. See strengths, weaknesses, and personalized growth analytics.",
    link: "/ats",
    cta: "View Analytics",
    accent: "#10b981",
    accentLight: "rgba(16,185,129,.08)",
  },
];

const STEPS = [
  { num: "01", title: "Choose Your Path", desc: "Pick AI mock interview or ATS resume analysis to kick off your prep.", icon: <Map size={24} /> },
  { num: "02", title: "AI Analyzes Everything", desc: "Responses, facial cues, resume keywords, skill gaps — assessed in real time.", icon: <Bot size={24} /> },
  { num: "03", title: "Get Your Results", desc: "Detailed scores, personalized feedback, and improvement roadmaps delivered instantly.", icon: <Rocket size={24} /> },
];

const Home = () => {
  const [taglineIdx, setTaglineIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setTaglineIdx((p) => (p + 1) % TAGLINES.length);
    }, 3200);
    return () => clearInterval(t);
  }, []);

  /* Magnetic CTA */
  const btnRef = useRef(null);
  const [mag, setMag] = useState({});
  const onMagMove = useCallback((e) => {
    const b = btnRef.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    setMag({ transform: `translate(${(e.clientX - r.left - r.width / 2) * 0.15}px,${(e.clientY - r.top - r.height / 2) * 0.15}px)` });
  }, []);
  const onMagLeave = useCallback(() => setMag({ transform: "translate(0,0)" }), []);

  /* Scroll reveals */
  useEffect(() => {
    const els = document.querySelectorAll(".sr");
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("sr-visible"); obs.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <Navbar />

      {/* ═══════════ HERO ═══════════ */}
      <section className="hq-hero" id="hero">
        <BackgroundDecorations />

        <div className="hq-hero__container">
          {/* Left column */}
          <div className="hq-hero__left">
            <div className="hq-hero__pill">
              <span className="hq-hero__pill-dot" />
              <span>AI Mock Interviews are live!</span>
              <span className="hq-hero__pill-arrow"><ArrowRight size={14} /></span>
            </div>

            <h1 className="hq-hero__heading">
              Your Career,<br />
              <span className="hq-hero__heading-rotating">
                <AnimatePresence mode="popLayout">
                  <motion.span
                    key={taglineIdx}
                    className="hq-hero__tag"
                    initial={{ y: 24, opacity: 0, filter: "blur(8px)" }}
                    animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                    exit={{ y: -24, opacity: 0, filter: "blur(8px)" }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 30,
                      mass: 1,
                    }}
                  >
                    {TAGLINES[taglineIdx]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>

            <p className="hq-hero__sub">
              AI-powered mock interviews, resume analysis, and career insights — everything you need to land your dream role, in one place.
            </p>

            <div className="hq-hero__ctas">
              <Link to="/ats" className="hq-hero__cta-link">
                <button
                  ref={btnRef}
                  className="hq-hero__cta-primary"
                  style={mag}
                  onMouseMove={onMagMove}
                  onMouseLeave={onMagLeave}
                >
                  Get Started Free <span className="hq-hero__cta-arrow"><ArrowRight size={18} /></span>
                </button>
              </Link>
              <Link to="/interview" className="hq-hero__cta-secondary">
                Try Mock Interview
              </Link>
            </div>

          </div>

          {/* Right column — scroll hint visual */}
          <div className="hq-hero__right">
            <div className="hq-hero__visual">
              <div className="hq-hero__visual-glow" />
              <div className="hq-hero__visual-card">
                <div className="hq-hero__visual-icon"><Sparkles size={40} color="#7c3aed" /></div>
                <h3>Meet Your AI Interviewer</h3>
                <p>Scroll down to see the magic</p>
                <div className="hq-hero__visual-scroll-hint">
                  <div className="hq-hero__scroll-mouse">
                    <MousePointer2 size={16} color="#7c3aed" />
                  </div>
                  <span>Scroll</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ LOGO MARQUEE ═══════════ */}
      <section className="hq-logos" id="brands">
        <p className="hq-logos__label">TRUSTED BY PROFESSIONALS FROM LEADING COMPANIES</p>
        <div className="hq-logos__track-wrap">
          <div className="hq-logos__track">
            {[...LOGOS, ...LOGOS, ...LOGOS].map((c, i) => (
              <div className="hq-logos__item" key={`${c.name}-${i}`}>
                <img src={c.logo} alt={c.name} />
                <span>{c.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ SCROLLYTELLING — ROBOT SEQUENCE ═══════════ */}
      <KeyboardScroll />

      {/* ═══════════ FEATURES ═══════════ */}
      <section className="hq-features" id="features">
        <div className="hq-features__inner">
          <div className="hq-features__header sr">
            <span className="hq-section-badge">What We Offer</span>
            <h2 className="hq-section-title">
              Everything to <em>Ace</em> Your Career
            </h2>
            <p className="hq-section-sub">
              Powerful AI tools designed to give you the competitive edge.
            </p>
          </div>

          <div className="hq-features__grid">
            {FEATURES.map((f, i) => (
              <div
                className="hq-features__card sr"
                key={f.title}
                style={{ "--card-accent": f.accent, "--card-accent-light": f.accentLight, transitionDelay: `${i * 0.1}s` }}
              >
                <div className="hq-features__card-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
                <Link to={f.link} className="hq-features__card-cta">
                  {f.cta} <span><ArrowRight size={16} /></span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ HOW IT WORKS ═══════════ */}
      <section className="hq-steps" id="how-it-works">
        <div className="hq-steps__inner">
          <div className="hq-steps__header sr">
            <span className="hq-section-badge">How It Works</span>
            <h2 className="hq-section-title">
              Three Simple <em>Steps</em>
            </h2>
            <p className="hq-section-sub">
              From choosing your path to getting AI-powered results — it's effortless.
            </p>
          </div>

          <div className="hq-steps__timeline">
            {STEPS.map((s, i) => (
              <div className="hq-steps__row sr" key={s.num} style={{ transitionDelay: `${i * 0.12}s` }}>
                <div className="hq-steps__num">{s.num}</div>
                <div className="hq-steps__connector" />
                <div className="hq-steps__card">
                  <span className="hq-steps__card-emoji">{s.icon}</span>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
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
