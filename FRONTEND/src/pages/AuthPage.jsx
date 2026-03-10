import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/images/Logo.png";
import "./AuthPage.css";

const QUOTES = [
    {
        title: "Your dream career, accelerated by Artificial Intelligence",
        sub: "Interactive AI tools to refine your resume, master interviews, and land offers faster.",
    },
    {
        title: "Mock Interviews that feel incredibly real",
        sub: "Practice with industry-specific scenarios and get real-time feedback on your answers.",
    },
    {
        title: "Data-driven insights to uncover skill gaps",
        sub: "Our ATS analyzer matches your profile against top tech standards to tell you what to learn next.",
    },
];

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AuthPage() {
    const navigate = useNavigate();
    const { login, isAuthenticated } = useAuth();

    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
    });

    const [focused, setFocused] = useState(null);
    const [quoteIdx, setQuoteIdx] = useState(0);
    const [fadeIn, setFadeIn] = useState(true);
    const [formVisible, setFormVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // If already authenticated, redirect to home
    useEffect(() => {
        if (isAuthenticated) {
            navigate("/");
        }
    }, [isAuthenticated, navigate]);

    useEffect(() => {
        setTimeout(() => setFormVisible(true), 100);
    }, []);

    useEffect(() => {
        const timer = setInterval(() => {
            setFadeIn(false);
            setTimeout(() => {
                setQuoteIdx((i) => (i + 1) % QUOTES.length);
                setFadeIn(true);
            }, 500);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrorMsg("");
    };

    const toggleMode = () => {
        setIsLogin(!isLogin);
        setFormData({ name: "", email: "", password: "", confirmPassword: "" });
        setErrorMsg("");
        setSuccessMsg("");
    };

    const validate = () => {
        if (!formData.email.trim()) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Enter a valid email address";
        if (!formData.password) return "Password is required";
        if (formData.password.length < 8) return "Password must be at least 8 characters";

        if (!isLogin) {
            if (!formData.name.trim()) return "Full name is required";
            if (formData.password !== formData.confirmPassword) return "Passwords do not match";
        }
        return "";
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const err = validate();
        if (err) {
            setErrorMsg(err);
            return;
        }

        setIsSubmitting(true);
        setErrorMsg("");
        setSuccessMsg("");

        try {
            const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
            const body = isLogin
                ? { email: formData.email, password: formData.password }
                : {
                    name: formData.name.trim(),
                    email: formData.email.trim(),
                    password: formData.password,
                };

            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });

            const data = await res.json();

            if (!res.ok) {
                setErrorMsg(data.message || "Something went wrong");
                setIsSubmitting(false);
                return;
            }

            if (isLogin) {
                setSuccessMsg("Welcome back! Redirecting...");
                setTimeout(() => {
                    login({ token: data.access_token, user: data.user });
                    navigate("/");
                }, 1200);
            } else {
                setSuccessMsg("Account created! Switching to login...");
                setTimeout(() => {
                    setIsLogin(true);
                    setFormData((prev) => ({ ...prev, password: "", confirmPassword: "", name: "" }));
                    setSuccessMsg("");
                    setIsSubmitting(false);
                }, 1500);
            }
        } catch {
            setErrorMsg("Unable to connect to server. Please try again.");
            setIsSubmitting(false);
        }
    };

    const quote = QUOTES[quoteIdx];

    return (
        <div className="auth-page">
            {/* Floating background shapes */}
            <div className="auth-page-bg-shape" />
            <div className="auth-page-bg-shape" />
            <div className="auth-page-bg-shape" />
            <div className="auth-page-bg-shape" />
            <div className="auth-page-bg-shape" />

            {/* Accent slashes */}
            <div className="auth-page-slashes">
                <div />
                <div />
            </div>

            {/* Main Card */}
            <div className="auth-page-card" style={{
                transform: formVisible ? "translateY(0) scale(1)" : "translateY(30px) scale(0.97)",
                opacity: formVisible ? 1 : 0,
                transition: "all 0.7s cubic-bezier(0.16, 1, 0.3, 1)"
            }}>
                {/* LEFT PANEL */}
                <div className="auth-page-left">
                    {/* Logo Bar */}
                    <div className="auth-page-logo-bar">
                        <Link to="/" className="auth-page-logo">
                            <img src={logo} alt="HIRE IQ" />
                            <div className="auth-page-logo-text">
                                HIRE<span className="auth-page-logo-accent"> IQ</span>
                            </div>
                        </Link>
                        <Link to="/" className="auth-page-home-link">
                            ← Back to Home
                        </Link>
                    </div>

                    {/* Heading */}
                    <div className="auth-page-heading">
                        <h1>{isLogin ? "Welcome Back! 👋" : "Join HireIQ 🚀"}</h1>
                        <p>
                            {isLogin
                                ? "Sign in to access your mocked interviews, parsed resumes, and AI learning roadmaps."
                                : "Create an account to supercharge your tech career with AI-driven insights."}
                        </p>
                    </div>

                    {/* Messages */}
                    {errorMsg && <div className="auth-page-server-error mb-4">{errorMsg}</div>}
                    {successMsg && <div className="auth-page-success mb-4">{successMsg}</div>}

                    {/* Form */}
                    <form className="auth-page-form" onSubmit={handleSubmit}>
                        {!isLogin && (
                            <div className="auth-page-field">
                                <label className={`auth-page-field-label ${focused === "name" || formData.name ? "floating" : "resting"} ${focused === "name" ? "focused" : ""}`}>
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    onFocus={() => setFocused("name")}
                                    onBlur={() => setFocused(null)}
                                    className="auth-page-input"
                                />
                            </div>
                        )}

                        <div className="auth-page-field">
                            <label className={`auth-page-field-label ${focused === "email" || formData.email ? "floating" : "resting"} ${focused === "email" ? "focused" : ""}`}>
                                Email Address
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                onFocus={() => setFocused("email")}
                                onBlur={() => setFocused(null)}
                                className="auth-page-input"
                            />
                        </div>

                        <div className="auth-page-field">
                            <label className={`auth-page-field-label ${focused === "password" || formData.password ? "floating" : "resting"} ${focused === "password" ? "focused" : ""}`}>
                                Password
                            </label>
                            <input
                                type={showPassword ? "text" : "password"}
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                onFocus={() => setFocused("password")}
                                onBlur={() => setFocused(null)}
                                className="auth-page-input"
                            />
                            <button
                                type="button"
                                className="auth-page-pw-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                tabIndex="-1"
                            >
                                {showPassword ? "👁️" : "🙈"}
                            </button>
                        </div>

                        {!isLogin && (
                            <div className="auth-page-field">
                                <label className={`auth-page-field-label ${focused === "confirmPassword" || formData.confirmPassword ? "floating" : "resting"} ${focused === "confirmPassword" ? "focused" : ""}`}>
                                    Confirm Password
                                </label>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="confirmPassword"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    onFocus={() => setFocused("confirmPassword")}
                                    onBlur={() => setFocused(null)}
                                    className="auth-page-input"
                                />
                            </div>
                        )}

                        {isLogin && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-8px' }}>
                                <a href="#" className="auth-page-forgot">
                                    Forgot Password?
                                </a>
                            </div>
                        )}

                        <button type="submit" className="auth-page-cta" disabled={isSubmitting}>
                            {isSubmitting && <span className="auth-page-spinner" />}
                            {isSubmitting ? "Processing..." : isLogin ? "Sign In →" : "Create Account →"}
                        </button>
                    </form>

                    {/* Toggle Mode */}
                    <p className="auth-page-toggle">
                        {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                        <button type="button" className="auth-page-toggle-btn" onClick={toggleMode}>
                            {isLogin ? "Sign up here" : "Sign in here"}
                        </button>
                    </p>

                    <p className="auth-page-footer">
                        By signing in, you agree to our Terms of Service and Privacy Policy. All rights reserved HireIQ 2026.
                    </p>
                </div>

                {/* RIGHT PANEL */}
                <div className="auth-page-right">
                    <div className="auth-page-right-bg" />
                    <div className="auth-page-right-decor-circle" />
                    <div className="auth-page-right-emoji">🎓</div>

                    <div className={`auth-page-quote-card ${fadeIn ? "fade-in" : "fade-out"}`}>
                        <div className="auth-page-quote-dots">
                            {QUOTES.map((_, i) => (
                                <div
                                    key={i}
                                    className={`auth-page-quote-dot ${i === quoteIdx ? "active" : "inactive"}`}
                                />
                            ))}
                        </div>
                        <h3 className="auth-page-quote-title">{quote.title}</h3>
                        <p className="auth-page-quote-sub">{quote.sub}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}