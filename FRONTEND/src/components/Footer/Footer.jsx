import { Link } from "react-router-dom";
import "./Footer.css";

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="footer">
            {/* Top gradient line */}
            <div className="footer-gradient-line" />

            <div className="footer-content">
                {/* Brand Column */}
                <div className="footer-brand">
                    <div className="footer-logo">
                        <span className="footer-logo-icon">🎓</span>
                        <span className="footer-logo-text">HireIQ</span>
                    </div>
                    <p className="footer-tagline">
                        AI-powered career platform for smarter interviews,
                        resume analysis, and job-ready insights.
                    </p>
                    <div className="footer-socials">
                        <a href="#" className="social-link" aria-label="Twitter">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
                            </svg>
                        </a>
                        <a href="#" className="social-link" aria-label="LinkedIn">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                                <rect x="2" y="9" width="4" height="12" />
                                <circle cx="4" cy="4" r="2" />
                            </svg>
                        </a>
                        <a href="#" className="social-link" aria-label="GitHub">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                            </svg>
                        </a>
                        <a href="#" className="social-link" aria-label="Instagram">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                            </svg>
                        </a>
                    </div>
                </div>

                {/* Links Columns */}
                <div className="footer-links-group">
                    <div className="footer-col">
                        <h4 className="footer-col-title">Product</h4>
                        <ul className="footer-links">
                            <li><Link to="/ats">ATS Resume Checker</Link></li>
                            <li><Link to="/">AI Mock Interview</Link></li>
                            <li><Link to="/">Skills Analysis</Link></li>
                            <li><Link to="/">Career Insights</Link></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4 className="footer-col-title">Resources</h4>
                        <ul className="footer-links">
                            <li><a href="#">Blog</a></li>
                            <li><a href="#">Documentation</a></li>
                            <li><a href="#">Resume Templates</a></li>
                            <li><a href="#">Interview Tips</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4 className="footer-col-title">Company</h4>
                        <ul className="footer-links">
                            <li><a href="#">About Us</a></li>
                            <li><a href="#">Careers</a></li>
                            <li><a href="#">Contact</a></li>
                            <li><a href="#">Partners</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4 className="footer-col-title">Legal</h4>
                        <ul className="footer-links">
                            <li><a href="#">Privacy Policy</a></li>
                            <li><a href="#">Terms of Service</a></li>
                            <li><a href="#">Cookie Policy</a></li>
                            <li><a href="#">GDPR</a></li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Newsletter */}
            <div className="footer-newsletter">
                <div className="newsletter-content">
                    <div className="newsletter-text">
                        <h4>Stay ahead in your career</h4>
                        <p>Get weekly AI career tips and industry insights.</p>
                    </div>
                    <div className="newsletter-form">
                        <input
                            type="email"
                            placeholder="Enter your email"
                            className="newsletter-input"
                        />
                        <button className="newsletter-btn">Subscribe</button>
                    </div>
                </div>
            </div>

            {/* Bottom Bar */}
            <div className="footer-bottom">
                <p className="footer-copyright">
                    © {currentYear} HireIQ. All rights reserved.
                </p>
                <div className="footer-bottom-links">
                    <a href="#">Status</a>
                    <span className="footer-dot">·</span>
                    <a href="#">Sitemap</a>
                    <span className="footer-dot">·</span>
                    <a href="#">Accessibility</a>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
