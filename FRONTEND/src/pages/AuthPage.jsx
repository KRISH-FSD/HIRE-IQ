import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { gsap } from "gsap";
import {
    ArrowLeft, ArrowRight, Eye, EyeOff,
    Facebook, Twitter, Linkedin, Instagram
} from "lucide-react";
import { useGoogleLogin } from "@react-oauth/google";

import artBg from "../assets/images/auth-art.png";
import "./AuthPage.css";

const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

export default function AuthPage() {
    const navigate = useNavigate();
    const { login, isAuthenticated } = useAuth();

    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        first_name: "", last_name: "", username: "", email: "", mobile: "",
        password: "", confirmPassword: "", otp_code: ""
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [acceptedPrivacyPolicy, setAcceptedPrivacyPolicy] = useState(false);

    const containerRef = useRef(null);
    const formPanelRef = useRef(null);
    const artPanelRef = useRef(null);
    const formAnimRef = useRef(null);

    // Initial Mount Animation
    useEffect(() => {
        const tl = gsap.timeline();
        
        // Container fade up
        tl.fromTo(containerRef.current, 
            { opacity: 0, y: 40, scale: 0.98 },
            { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: "power3.out" }
        )
        // Art panel slide in
        .fromTo(artPanelRef.current,
            { opacity: 0, x: -40 },
            { opacity: 1, x: 0, duration: 0.6, ease: "power2.out" },
            "-=0.5"
        )
        // Form items stagger in
        .fromTo(formAnimRef.current.children,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power2.out" },
            "-=0.4"
        );
    }, []);

    // Google Login Handler
    const handleGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setIsSubmitting(true);
            setErrorMsg("");
            try {
                const res = await api.post("/api/auth/google", { token: tokenResponse.access_token });
                login({ user: res.data.user });
                setSuccessMsg("Success! Redirecting...");
                setTimeout(() => navigate("/dashboard"), 1000);
            } catch (err) {
                setErrorMsg(err.response?.data?.message || "Google Sign-In failed");
            } finally {
                setIsSubmitting(false);
            }
        },
        onError: () => setErrorMsg("Google login cancelled.")
    });

    useEffect(() => {
        if (isAuthenticated) navigate("/");
    }, [isAuthenticated, navigate]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        setErrorMsg("");
    };

    const toggleMode = () => {
        // Animate out current form
        gsap.to(formAnimRef.current.children, {
            opacity: 0,
            x: isLogin ? -20 : 20,
            duration: 0.3,
            stagger: 0.03,
            ease: "power2.in",
            onComplete: () => {
                setIsLogin(!isLogin);
                setFormData({
                    first_name: "", last_name: "", username: "", email: "", mobile: "",
                    password: "", confirmPassword: "", otp_code: ""
                });
                setAcceptedPrivacyPolicy(false);
                setErrorMsg("");
                setSuccessMsg("");

                // Animate in new form
                gsap.fromTo(formAnimRef.current.children, 
                    { opacity: 0, x: isLogin ? 20 : -20 },
                    { opacity: 1, x: 0, duration: 0.4, stagger: 0.04, ease: "power2.out", delay: 0.05 }
                );
            }
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrorMsg("");
        setSuccessMsg("");

        try {
            if (!isLogin && formData.password !== formData.confirmPassword) {
                setErrorMsg("Passwords do not match.");
                setIsSubmitting(false);
                return;
            }

            if (!isLogin && !acceptedPrivacyPolicy) {
                setErrorMsg("Please accept the Privacy Policy to create your account.");
                setIsSubmitting(false);
                return;
            }

            const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
            const res = await api.post(endpoint, isLogin ? { email: formData.email, password: formData.password } : { ...formData });
            if (isLogin) {
                login({ user: res.data.user });
                navigate("/dashboard");
            } else {
                setSuccessMsg("Registration successful! Sign in now.");
                toggleMode();
                setIsSubmitting(false);
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.message || "Authentication failed.");
            setIsSubmitting(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container" ref={containerRef}>

                {/* ── LEFT PANEL: ARTISTIC ── */}
                <div className="auth-panel-art" ref={artPanelRef}>
                    <img src={artBg} className="bg-art" alt="Background Art" />
                    <div className="art-overlay">
                        <div className="art-header">
                            <Link to="/" className="title">HIREIQ</Link>
                            <div className="nav-links">
                                <button onClick={() => !isLogin && toggleMode()} className="nav-link" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>Sign In</button>
                                <button onClick={() => isLogin && toggleMode()} className="btn-join">Join Us</button>
                            </div>
                        </div>

                        <div className="art-footer">
                            <div className="art-profile">
                                <img src="https://ui-avatars.com/api/?name=Hire+IQ&background=7c3aed&color=fff" alt="Avatar" />
                                <div className="art-profile-info">
                                    <h4>HireIQ AI</h4>
                                    <p>Your Career Partner</p>
                                </div>
                            </div>
                            <div className="art-arrows">
                                <div className="art-arrow-btn"><ArrowLeft size={16} /></div>
                                <div className="art-arrow-btn"><ArrowRight size={16} /></div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT PANEL: FORM ── */}
                <div className="auth-panel-form" ref={formPanelRef}>
                    <div className="form-body" ref={formAnimRef}>
                        <h2>{isLogin ? "Hi Professional" : "Join HireIQ"}</h2>
                        <p className="welcome">
                            {isLogin ? "Welcome back to HIREIQ" : "Create your account today"}
                        </p>

                        <form onSubmit={handleSubmit} style={{ width: '100%' }}>
                            {!isLogin && (
                                <div style={{ display: 'flex', gap: '12px', marginBottom: '8px' }}>
                                    <div className="modern-input-group" style={{ flex: 1, marginBottom: 0 }}>
                                        <label>First Name</label>
                                        <input type="text" name="first_name" className="modern-input" placeholder="First Name" value={formData.first_name} onChange={handleChange} required />
                                    </div>
                                    <div className="modern-input-group" style={{ flex: 1, marginBottom: 0 }}>
                                        <label>Last Name</label>
                                        <input type="text" name="last_name" className="modern-input" placeholder="Last Name" value={formData.last_name} onChange={handleChange} required />
                                    </div>
                                </div>
                            )}

                            {!isLogin && (
                                <>
                                    <div className="modern-input-group">
                                        <label>Username</label>
                                        <input type="text" name="username" className="modern-input" placeholder="Desired Username" value={formData.username} onChange={handleChange} required />
                                    </div>
                                    <div className="modern-input-group">
                                        <label>Email Address</label>
                                        <input type="email" name="email" className="modern-input" placeholder="Email Address" value={formData.email} onChange={handleChange} required />
                                    </div>
                                </>
                            )}

                            {isLogin && (
                                <>
                                    <div className="modern-input-group">
                                        <label>Email</label>
                                        <input type="email" name="email" className="modern-input" placeholder="name@email.com" value={formData.email} onChange={handleChange} required />
                                    </div>
                                    <div className="modern-input-group" style={{ marginBottom: '8px' }}>
                                        <label>Password</label>
                                        <div className="modern-input-wrap">
                                            <input type={showPassword ? "text" : "password"} name="password" className="modern-input" placeholder="••••••••" value={formData.password} onChange={handleChange} required />
                                            <button type="button" style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => setShowPassword(!showPassword)}>
                                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        </div>
                                        <Link to="#" className="forgot-pwd">Forgot password?</Link>
                                    </div>
                                </>
                            )}

                            {!isLogin && (
                                <>
                                    <div style={{ display: 'flex', gap: '12px', marginBottom: '8px' }}>
                                        <div className="modern-input-group" style={{ flex: 1, marginBottom: 0 }}>
                                            <label>Password</label>
                                            <input type={showPassword ? "text" : "password"} name="password" className="modern-input" placeholder="Password" value={formData.password} onChange={handleChange} required />
                                        </div>
                                        <div className="modern-input-group" style={{ flex: 1, marginBottom: 0 }}>
                                            <label>Confirm</label>
                                            <input type={showPassword ? "text" : "password"} name="confirmPassword" className="modern-input" placeholder="Confirm" value={formData.confirmPassword} onChange={handleChange} required />
                                        </div>
                                    </div>
                                    <label className="signup-policy-check">
                                        <input
                                            type="checkbox"
                                            checked={acceptedPrivacyPolicy}
                                            onChange={(e) => {
                                                setAcceptedPrivacyPolicy(e.target.checked);
                                                setErrorMsg("");
                                            }}
                                            required
                                        />
                                        <span>
                                            I agree to the <Link to="/privacy-policy">Privacy Policy</Link> and understand how my account information is used.
                                        </span>
                                    </label>
                                </>
                            )}

                            {errorMsg && <p style={{ color: 'var(--accent)', fontSize: '13px', margin: '8px 0', fontWeight: '500' }}>{errorMsg}</p>}
                            {successMsg && <p style={{ color: 'var(--green, #10B981)', fontSize: '13px', margin: '8px 0', fontWeight: '500' }}>{successMsg}</p>}

                            {hasGoogleClientId && (
                                <button type="button" className="btn-google-modern" onClick={() => handleGoogleLogin()}>
                                    <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" alt="G" width="18" height="18" />
                                    <span>{isLogin ? "Login with Google" : "Sign up with Google"}</span>
                                </button>
                            )}

                            <div className="modern-divider">or seamlessly</div>

                            <button type="submit" className="btn-primary-modern" disabled={isSubmitting}>
                                {isSubmitting ? "Processing..." : (isLogin ? "Login" : "Register")}
                            </button>
                        </form>

                        <div className="form-footer">
                            {isLogin ? "Don't have an account?" : "Existing user?"}
                            <button onClick={toggleMode} style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: '6px' }}>
                                {isLogin ? "Sign up now" : "Sign in"}
                            </button>
                        </div>

                        <div className="social-links-row">
                            <div className="social-icon-btn"><Facebook size={18} /></div>
                            <div className="social-icon-btn"><Twitter size={18} /></div>
                            <div className="social-icon-btn"><Linkedin size={18} /></div>
                            <div className="social-icon-btn"><Instagram size={18} /></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
