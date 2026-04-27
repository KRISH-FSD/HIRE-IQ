import { Link } from "react-router-dom";
import { Compass, ShieldCheck, Sparkles, Target } from "lucide-react";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import "./CompanyPage.css";

const valueCards = [
  {
    icon: <Target size={22} />,
    title: "Career-first design",
    copy: "Every tool is built to reduce noise and help candidates focus on preparation, clarity, and measurable improvement.",
  },
  {
    icon: <Sparkles size={22} />,
    title: "Practical AI guidance",
    copy: "We turn AI into simple workflows that feel useful in real career moments, from interview practice to resume review.",
  },
  {
    icon: <ShieldCheck size={22} />,
    title: "Trust and transparency",
    copy: "We aim for a product experience that feels professional, respectful, and easy to understand at every step.",
  },
];

const milestones = [
  {
    step: "01",
    title: "Understand your starting point",
    copy: "HireIQ helps you review resumes, practice interviews, and spot improvement areas quickly.",
  },
  {
    step: "02",
    title: "Build confidence with feedback",
    copy: "We transform responses and performance signals into focused suggestions you can actually act on.",
  },
  {
    step: "03",
    title: "Move forward with direction",
    copy: "The goal is not just analysis. It is a clearer path to stronger applications and better interview outcomes.",
  },
];

export default function AboutPage() {
  return (
    <div className="company-page company-page--about">
      <Navbar />

      <section className="company-page__section">
        <div className="company-page__container">
          <div className="company-page__hero">
            <div className="company-page__hero-card">
              <div className="company-page__eyebrow">
                <Compass size={14} />
                About HireIQ
              </div>
              <h1 className="company-page__title">
                Professional AI tools for a more <span>confident career journey</span>
              </h1>
              <p className="company-page__lead">
                HireIQ is designed to help students and professionals prepare smarter. We bring interview practice,
                resume analysis, and career-focused insights into one clean experience that feels modern, minimal, and useful.
              </p>
              <div className="company-page__hero-actions">
                <Link to="/login" className="company-page__button">Get Started</Link>
                <Link to="/privacy-policy" className="company-page__button-secondary">Privacy Policy</Link>
              </div>

              <div className="company-page__trust-strip">
                <div className="company-page__trust-item">
                  <span className="company-page__trust-value">AI-first</span>
                  <span className="company-page__trust-label">Practical workflows that feel simple to use.</span>
                </div>
                <div className="company-page__trust-item">
                  <span className="company-page__trust-value">Focused</span>
                  <span className="company-page__trust-label">Built around career growth, not feature clutter.</span>
                </div>
                <div className="company-page__trust-item">
                  <span className="company-page__trust-value">Professional</span>
                  <span className="company-page__trust-label">Clean structure aligned with the existing HireIQ UI.</span>
                </div>
              </div>
            </div>

            <div className="company-page__hero-meta">
              <div className="company-page__panel company-page__panel--feature">
                <div className="company-page__panel-label">Our mission</div>
                <div className="company-page__panel-value">Make career preparation simpler and smarter.</div>
                <p className="company-page__panel-copy">
                  We want users to spend less time guessing what to improve and more time acting on clear feedback.
                </p>
              </div>

              <div className="company-page__panel-group">
                <div className="company-page__panel company-page__panel--compact">
                  <div className="company-page__panel-label">What we believe</div>
                  <p className="company-page__panel-copy">
                    Great career tools should feel calm, credible, and easy to navigate.
                  </p>
                </div>
                <div className="company-page__panel company-page__panel--compact">
                  <div className="company-page__panel-label">Experience goal</div>
                  <p className="company-page__panel-copy">
                    Structured insights, cleaner decisions, and a more confident user journey.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="company-page__content">
        <div className="company-page__container company-page__stack">
          <div className="company-page__split-block">
            <div className="company-page__section-header company-page__section-header--tight">
              <div className="company-page__eyebrow">What sets us apart</div>
              <h2 className="company-page__section-title">
                Built for <span>clarity, growth, and trust</span>
              </h2>
            </div>
            <div className="company-page__story-card">
              <p className="company-page__section-copy">
                HireIQ combines a modern interface with structured AI assistance so users can move from uncertainty to action with less friction.
              </p>
              <p className="company-page__story-note">
                The product direction stays intentionally minimal: fewer distractions, stronger guidance, and a cleaner path from preparation to performance.
              </p>
            </div>
          </div>

          <div className="company-page__grid">
            {valueCards.map((card) => (
              <article className="company-page__card company-page__card--feature" key={card.title}>
                <div className="company-page__card-icon">{card.icon}</div>
                <h3>{card.title}</h3>
                <p>{card.copy}</p>
              </article>
            ))}
          </div>

          <div className="company-page__journey-header">
            <div className="company-page__section-header company-page__section-header--tight">
              <div className="company-page__eyebrow">How we support users</div>
              <h2 className="company-page__section-title">
                A simple <span>three-step experience</span>
              </h2>
            </div>
            <p className="company-page__section-copy company-page__journey-copy">
              The flow is designed to feel guided and balanced, helping users understand where they are, what to improve, and what to do next.
            </p>
          </div>

          <div className="company-page__timeline company-page__timeline--about">
            {milestones.map((item) => (
              <article className="company-page__timeline-item company-page__timeline-item--about" key={item.step}>
                <div className="company-page__timeline-step">Step {item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>

          <div className="company-page__cta">
            <h3>Want to know how we handle data and privacy?</h3>
            <p>
              You can review the platform privacy details before creating an account. We added a direct consent step in sign up for a clearer, more professional onboarding flow.
            </p>
            <div className="company-page__cta-links">
              <Link to="/privacy-policy" className="company-page__button">View Privacy Policy</Link>
              <Link to="/login" className="company-page__button-secondary">Create Account</Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
