import { Link } from "react-router-dom";
import "./Footer.css";
import { 
  Twitter, Linkedin, Github, 
  Layers, Rocket, GraduationCap, 
  Layout, BarChart3, HelpCircle 
} from "lucide-react";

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
                                <Layers size={24} />
                            </div>
                            <span className="hq-footer__logo-text">HireIQ</span>
                        </div>
                        <p className="hq-footer__brand-desc">
                            The ultimate AI platform for interview prep, resume analysis, and career coaching.
                        </p>
                        <div className="hq-footer__socials">
                            <a href="#" aria-label="Twitter"><Twitter size={20} strokeWidth={1.5} /></a>
                            <a href="#" aria-label="LinkedIn"><Linkedin size={20} strokeWidth={1.5} /></a>
                            <a href="#" aria-label="GitHub"><Github size={20} strokeWidth={1.5} /></a>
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
