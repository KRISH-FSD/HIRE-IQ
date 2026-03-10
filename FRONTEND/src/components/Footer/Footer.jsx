import { Link } from "react-router-dom";
import "./Footer.css";

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="hq-footer">
            <div className="hq-footer__bg">
                <div className="hq-footer__bg-glow" />
                <div className="hq-footer__bg-grid" />
            </div>

            <div className="hq-footer__container">
                {/* ── Top Newsletter / CTA Callout ── */}
                <div className="hq-footer__cta">
                    <div className="hq-footer__cta-content">
                        <h2 className="hq-footer__cta-title">
                            Ready to <span>Upgrade</span> Your Career?
                        </h2>
                        <p className="hq-footer__cta-desc">
                            Join thousands of professionals landing their dream roles with AI-powered insights.
                        </p>
                    </div>
                    <div className="hq-footer__cta-form">
                        <input type="email" placeholder="Enter your email address" className="hq-footer__input" />
                        <button className="hq-footer__btn">Get Started</button>
                    </div>
                </div>

                <div className="hq-footer__divider" />

                {/* ── Main Links Area ── */}
                <div className="hq-footer__main">
                    {/* Brand */}
                    <div className="hq-footer__brand">
                        <div className="hq-footer__logo">
                            <div className="hq-footer__logo-icon">
                                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <span className="hq-footer__logo-text">HireIQ</span>
                        </div>
                        <p className="hq-footer__brand-desc">
                            The ultimate AI platform for interview prep, resume analysis, and career coaching.
                        </p>
                        <div className="hq-footer__socials">
                            <a href="#" aria-label="Twitter"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg></a>
                            <a href="#" aria-label="LinkedIn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg></a>
                            <a href="#" aria-label="GitHub"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" /></svg></a>
                        </div>
                    </div>

                    {/* Links */}
                    <div className="hq-footer__links-grid">
                        <div className="hq-footer__col">
                            <h4>Product</h4>
                            <ul>
                                <li><Link to="/interview">AI Interviews</Link></li>
                                <li><Link to="/ats">ATS Analyzer</Link></li>
                                <li><a href="#">Career Hub</a></li>
                                <li><a href="#">Pricing</a></li>
                            </ul>
                        </div>
                        <div className="hq-footer__col">
                            <h4>Resources</h4>
                            <ul>
                                <li><a href="#">Blog</a></li>
                                <li><a href="#">Success Stories</a></li>
                                <li><a href="#">Interview Guides</a></li>
                                <li><a href="#">Help Center</a></li>
                            </ul>
                        </div>
                        <div className="hq-footer__col">
                            <h4>Company</h4>
                            <ul>
                                <li><a href="#">About</a></li>
                                <li><a href="#">Careers</a></li>
                                <li><a href="#">Press</a></li>
                                <li><a href="#">Contact</a></li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* ── Bottom Bar ── */}
                <div className="hq-footer__bottom">
                    <p>© {currentYear} HireIQ. Engineered for your success.</p>
                    <div className="hq-footer__legal">
                        <a href="#">Privacy</a>
                        <span>·</span>
                        <a href="#">Terms</a>
                        <span>·</span>
                        <a href="#">Cookies</a>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
