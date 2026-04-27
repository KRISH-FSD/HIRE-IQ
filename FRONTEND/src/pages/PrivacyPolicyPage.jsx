import { Link } from "react-router-dom";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import "./CompanyPage.css";

const policySections = [
  {
    title: "Information we collect",
    copy: "We may collect account details you provide during sign up, such as your name, email address, username, and other information needed to support your use of HireIQ.",
    bullets: [
      "Profile information you submit while creating or managing your account.",
      "Usage-related information needed to improve product performance and reliability.",
      "Content you voluntarily upload or enter when using interview and resume-related features.",
    ],
  },
  {
    title: "How we use information",
    copy: "Your information is used to operate the platform, personalize core features, improve user experience, and communicate important service updates when needed.",
    bullets: [
      "To provide account access and core product functionality.",
      "To improve recommendations, feedback quality, and platform usability.",
      "To maintain security, prevent misuse, and support troubleshooting.",
    ],
  },
  {
    title: "Data protection",
    copy: "We aim to use reasonable safeguards to protect user information and maintain a professional, trustworthy platform experience.",
    bullets: [
      "Access is limited to service-related needs.",
      "We review product flows with privacy and clarity in mind.",
      "Users can contact the team for account-related privacy questions.",
    ],
  },
  {
    title: "User choice",
    copy: "By creating an account, you acknowledge this privacy policy. You should review it whenever material changes are made to the platform or its policies.",
    bullets: [
      "You can review this page before registration from the sign up form.",
      "You may choose not to create an account if you do not agree with the policy.",
      "Policy content may be updated to reflect product improvements or legal requirements.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="company-page">
      <Navbar />

      <section className="company-page__section">
        <div className="company-page__container">
          <div className="company-page__hero">
            <div className="company-page__hero-card">
              <div className="company-page__eyebrow">
                <LockKeyhole size={14} />
                Privacy Policy
              </div>
              <h1 className="company-page__title">
                Clear privacy information for a <span>professional sign-up experience</span>
              </h1>
              <p className="company-page__lead">
                This page explains, in a concise way, how HireIQ may collect, use, and protect information related to your account and product usage.
              </p>
            </div>

            <div className="company-page__hero-meta">
              <div className="company-page__panel">
                <div className="company-page__panel-label">Consent notice</div>
                <div className="company-page__panel-value">Required during registration</div>
                <p className="company-page__panel-copy">
                  New users must accept this privacy policy through a checkbox before creating an account.
                </p>
              </div>

              <div className="company-page__panel">
                <div className="company-page__panel-label">Good practice</div>
                <p className="company-page__panel-copy">
                  Review this policy regularly so you understand how the platform handles information as the product evolves.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="company-page__content">
        <div className="company-page__container company-page__stack">
          <div className="company-page__section-header">
            <div className="company-page__eyebrow">
              <ShieldCheck size={14} />
              Policy overview
            </div>
            <h2 className="company-page__section-title">
              Designed to be <span>easy to read and easy to find</span>
            </h2>
            <p className="company-page__section-copy">
              We kept this page structured and minimal so users can understand the key points quickly before joining the platform.
            </p>
          </div>

          <div className="company-page__policy-grid">
            {policySections.map((section) => (
              <article className="company-page__policy-block" key={section.title}>
                <h3>{section.title}</h3>
                <p>{section.copy}</p>
                <ul className="company-page__policy-list">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="company-page__cta">
            <h3>Ready to continue?</h3>
            <p>
              If you are comfortable with this policy, you can return to the sign up page and create your account.
            </p>
            <div className="company-page__cta-links">
              <Link to="/login" className="company-page__button">Go to Sign Up</Link>
              <Link to="/about" className="company-page__button-secondary">Learn About HireIQ</Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
