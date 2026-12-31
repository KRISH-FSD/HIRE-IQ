import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[a-zA-Z0-9_]{3,}$/;
const passwordRules = [
    { test: (value) => value.length >= 8, message: "Password must be at least 8 characters." },
    { test: (value) => /[A-Z]/.test(value), message: "Password must contain an uppercase letter." },
    { test: (value) => /[a-z]/.test(value), message: "Password must contain a lowercase letter." },
    { test: (value) => /\d/.test(value), message: "Password must contain a digit." },
    { test: (value) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(value), message: "Password must contain a special character." },
];

export default function AuthPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, loginAsGuest, isAuthenticated } = useAuth();
    const redirectTarget = location.state?.from?.pathname || "/dashboard";

    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        first_name: "", last_name: "", username: "", email: "", mobile: "",
        password: "", confirmPassword: "", otp_code: ""
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isRequestingOtp, setIsRequestingOtp] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [otpModalOpen, setOtpModalOpen] = useState(false);
    const [otpRequested, setOtpRequested] = useState(false);
    const [otpCooldown, setOtpCooldown] = useState(0);
    const [otpStatusMsg, setOtpStatusMsg] = useState("");
    const [otpErrorMsg, setOtpErrorMsg] = useState("");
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
        if (isAuthenticated) navigate(redirectTarget, { replace: true });
    }, [isAuthenticated, navigate, redirectTarget]);

    useEffect(() => {
        if (otpCooldown <= 0) return undefined;

        const timer = window.setInterval(() => {
            setOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [otpCooldown]);

    const handleChange = (e) => {
        const { name } = e.target;
        let { value } = e.target;
        if (name === "otp_code") value = value.replace(/\D/g, "").slice(0, 6);
        if (name === "email") value = value.trimStart();
        setFormData(prev => ({ ...prev, [name]: value }));
        setErrorMsg("");
        setOtpErrorMsg("");
    };

    const resetSignupFlow = () => {
        setOtpRequested(false);
        setOtpModalOpen(false);
        setOtpCooldown(0);
        setOtpStatusMsg("");
        setOtpErrorMsg("");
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
                resetSignupFlow();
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

    const validateSignupForm = () => {
        if (!formData.first_name.trim() || !formData.last_name.trim()) {
            return "First name and last name are required.";
        }
        if (!formData.username.trim()) {
            return "Username is required.";
        }
        if (!usernamePattern.test(formData.username.trim())) {
            return "Username must be at least 3 characters and use only letters, numbers, and underscores.";
        }
        if (!formData.email.trim()) {
            return "Email is required.";
        }
        if (!emailPattern.test(formData.email.trim())) {
            return "Enter a valid email address.";
        }
        if (!formData.password) {
            return "Password is required.";
        }
        const failedRule = passwordRules.find((rule) => !rule.test(formData.password));
        if (failedRule) {
            return failedRule.message;
        }
        if (formData.password !== formData.confirmPassword) {
            return "Passwords do not match.";
        }
        if (!acceptedPrivacyPolicy) {
            return "Please accept the Privacy Policy to create your account.";
        }

        return "";
    };

    const requestOtp = async ({ resend = false } = {}) => {
        const validationError = validateSignupForm();
        if (validationError) {
            setErrorMsg(validationError);
            return;
        }

        setIsRequestingOtp(true);
        setErrorMsg("");
        setOtpErrorMsg("");
        setSuccessMsg("");

        try {
            const normalizedEmail = formData.email.trim().toLowerCase();
            await api.post("/api/auth/request-otp", { email: normalizedEmail });

            setFormData((prev) => ({ ...prev, email: normalizedEmail, otp_code: "" }));
            setOtpRequested(true);
            setOtpModalOpen(true);
            setOtpCooldown(60);
            setOtpStatusMsg(
                resend
                    ? `A fresh verification code was sent to ${normalizedEmail}.`
                    : `Verification code sent to ${normalizedEmail}.`
            );
        } catch (err) {
            const message = err.response?.data?.message || "Failed to send verification code.";
            if (resend) {
                setOtpErrorMsg(message);
            } else {
                setErrorMsg(message);
            }
        } finally {
            setIsRequestingOtp(false);
        }
    };

    const handleOtpModalClose = () => {
        setOtpModalOpen(false);
        setOtpErrorMsg("");
    };

    const handleRegisterWithOtp = async () => {
        if (!otpRequested) {
            setOtpErrorMsg("Request a verification code before creating your account.");
            return;
        }

        if (!formData.otp_code.trim()) {
            setOtpErrorMsg("Verification code is required.");
            return;
        }

        setIsSubmitting(true);
        setOtpErrorMsg("");
        setOtpStatusMsg("");

        try {
            const res = await api.post("/api/auth/register", {
                ...formData,
                email: formData.email.trim().toLowerCase(),
                otp_code: formData.otp_code.trim(),
            });

            login({ user: res.data.user });
            setSuccessMsg("Account created successfully. Redirecting...");
            setAcceptedPrivacyPolicy(false);
            resetSignupFlow();
            setFormData({
                first_name: "", last_name: "", username: "", email: "", mobile: "",
                password: "", confirmPassword: "", otp_code: ""
            });
            navigate("/dashboard");
        } catch (err) {
            setOtpErrorMsg(err.response?.data?.message || "Verification failed.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGuestLogin = async () => {
        setIsSubmitting(true);
        setErrorMsg("");
        setSuccessMsg("");
        try {
            const guestUser = await loginAsGuest();
            setSuccessMsg(`Signed in as ${guestUser?.name || "Guest"}. Redirecting...`);
            navigate(redirectTarget, { replace: true });
        } catch (err) {
            setErrorMsg(err.response?.data?.message || "Guest login failed. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        try {
            if (!isLogin) {
                await requestOtp();
                return;
            }

            setIsSubmitting(true);
            const res = await api.post("/api/auth/login", { email: formData.email, password: formData.password });
            login({ user: res.data.user });
            navigate("/dashboard");
        } catch (err) {
            setErrorMsg(err.response?.data?.message || "Authentication failed.");
        }
        setIsSubmitting(false);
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
                                    {otpRequested && (
                                        <div className="otp-entry-hint">
                                            <span>Verification pending for {formData.email.trim().toLowerCase()}</span>
                                            <button
                                                type="button"
                                                onClick={() => setOtpModalOpen(true)}
                                            >
                                                Enter code
                                            </button>
                                        </div>
                                    )}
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

                            <button type="submit" className="btn-primary-modern" disabled={isSubmitting || isRequestingOtp}>
                                {isSubmitting || isRequestingOtp
                                    ? "Processing..."
                                    : (isLogin ? "Login" : "Send Verification Code")}
                            </button>

                            <button
                                type="button"
                                className="btn-google-modern"
                                style={{ marginTop: '10px' }}
                                onClick={handleGuestLogin}
                                disabled={isSubmitting || isRequestingOtp}
                            >
                                <span>Continue as Guest (Temporary)</span>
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

            {!isLogin && otpModalOpen && (
                <div className="otp-modal-backdrop" onClick={handleOtpModalClose}>
                    <div className="otp-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="otp-modal__header">
                            <div>
                                <h3>Verify Your Email</h3>
                                <p>Enter the 6-digit code sent to {formData.email.trim().toLowerCase()}.</p>
                            </div>
                            <button type="button" className="otp-modal__close" onClick={handleOtpModalClose}>x</button>
                        </div>

                        <div className="modern-input-group otp-modal__input">
                            <label>Verification Code</label>
                            <input
                                type="text"
                                name="otp_code"
                                className="modern-input otp-modal__field"
                                placeholder="Enter 6-digit code"
                                value={formData.otp_code}
                                onChange={handleChange}
                                maxLength={6}
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                pattern="[0-9]{6}"
                            />
                        </div>

                        {otpStatusMsg && <p className="otp-modal__status otp-modal__status--success">{otpStatusMsg}</p>}
                        {otpErrorMsg && <p className="otp-modal__status otp-modal__status--error">{otpErrorMsg}</p>}

                        <div className="otp-modal__actions">
                            <button
                                type="button"
                                className="btn-google-modern otp-modal__secondary"
                                onClick={() => requestOtp({ resend: true })}
                                disabled={isRequestingOtp || otpCooldown > 0}
                            >
                                {isRequestingOtp
                                    ? "Sending..."
                                    : otpCooldown > 0
                                        ? `Resend in ${otpCooldown}s`
                                        : "Resend Code"}
                            </button>
                            <button
                                type="button"
                                className="btn-primary-modern otp-modal__primary"
                                onClick={handleRegisterWithOtp}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "Creating Account..." : "Verify & Create Account"}
                            </button>
                        </div>

                        <button type="button" className="otp-modal__back" onClick={handleOtpModalClose}>
                            Back to signup form
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
