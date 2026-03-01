import { useState, useEffect, useCallback, useRef } from "react";
import "./AuthModal.css";

// ─── SVG Icons ───────────────────────────────────────
const EyeIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const EyeOffIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
);

// ─── Password Strength Helpers ───────────────────────
const PW_REQUIREMENTS = [
    { key: "length", label: "8+ chars", test: (pw) => pw.length >= 8 },
    { key: "upper", label: "Uppercase", test: (pw) => /[A-Z]/.test(pw) },
    { key: "lower", label: "Lowercase", test: (pw) => /[a-z]/.test(pw) },
    { key: "digit", label: "Number", test: (pw) => /\d/.test(pw) },
    { key: "special", label: "Special", test: (pw) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw) },
];

const getStrength = (pw) => {
    if (!pw) return { level: 0, label: "" };
    const passed = PW_REQUIREMENTS.filter((r) => r.test(pw)).length;
    if (passed <= 1) return { level: 1, label: "Weak" };
    if (passed <= 2) return { level: 2, label: "Fair" };
    if (passed <= 3) return { level: 3, label: "Good" };
    return { level: 4, label: "Strong" };
};

const STRENGTH_CLASS = ["", "weak", "fair", "good", "strong"];

// ─── Validation ──────────────────────────────────────
const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

const validate = (fields, isLogin) => {
    const errs = {};

    // Email
    if (!fields.email.trim()) {
        errs.email = "Email is required";
    } else if (!EMAIL_REGEX.test(fields.email)) {
        errs.email = "Enter a valid email address";
    }

    // Password
    if (!fields.password) {
        errs.password = "Password is required";
    } else if (fields.password.length < 8) {
        errs.password = "Must be at least 8 characters";
    }

    if (!isLogin) {
        // Name
        if (!fields.name.trim()) {
            errs.name = "Full name is required";
        } else if (fields.name.trim().length < 2) {
            errs.name = "Name must be at least 2 characters";
        } else if (!/^[a-zA-Z\s.\-']+$/.test(fields.name.trim())) {
            errs.name = "Name can only contain letters, spaces, and hyphens";
        }

        // Confirm password
        if (!fields.confirmPassword) {
            errs.confirmPassword = "Please confirm your password";
        } else if (fields.password !== fields.confirmPassword) {
            errs.confirmPassword = "Passwords do not match";
        }

        // Enforce strong password on signup
        const strength = getStrength(fields.password);
        if (fields.password && strength.level < 3) {
            errs.password = "Password is too weak — add uppercase, number, or special char";
        }
    }

    return errs;
};

// ─── API Base URL ────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

// ═════════════════════════════════════════════════════
//  AUTH MODAL COMPONENT
// ═════════════════════════════════════════════════════
const AuthModal = ({ isOpen, onClose, initialMode = "login", onAuthSuccess }) => {
    const [mode, setMode] = useState(initialMode);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [errors, setErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const modalRef = useRef(null);
    const isLogin = mode === "login";

    // Sync initialMode when prop changes
    useEffect(() => {
        if (isOpen) {
            setMode(initialMode);
            setFormData({ name: "", email: "", password: "", confirmPassword: "" });
            setErrors({});
            setServerError("");
            setSuccessMsg("");
            setShowPassword(false);
            setShowConfirm(false);
            setIsSubmitting(false);
        }
    }, [isOpen, initialMode]);

    // Lock body scroll
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        }
        return () => {
            document.body.style.overflow = "";
        };
    }, [isOpen]);

    // Escape key
    const handleKeyDown = useCallback(
        (e) => {
            if (e.key === "Escape" && isOpen) onClose();
        },
        [isOpen, onClose]
    );

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    // ─── Handlers ────────────────────────────────────
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        // Clear field error on type
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: "" }));
        }
        setServerError("");
    };

    const switchMode = () => {
        setMode((m) => (m === "login" ? "signup" : "login"));
        setErrors({});
        setServerError("");
        setSuccessMsg("");
        setShowPassword(false);
        setShowConfirm(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validationErrors = validate(formData, isLogin);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsSubmitting(true);
        setServerError("");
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
                setServerError(data.message || "Something went wrong");
                return;
            }

            if (isLogin) {
                // Store token & notify parent
                localStorage.setItem("hireiq_token", data.access_token);
                if (data.user) {
                    localStorage.setItem("hireiq_user", JSON.stringify(data.user));
                }
                setSuccessMsg("Welcome back! Logging you in…");
                setTimeout(() => {
                    onAuthSuccess?.({
                        token: data.access_token,
                        user: data.user || null,
                    });
                    onClose();
                }, 1200);
            } else {
                setSuccessMsg("Account created! Switching to login…");
                setTimeout(() => {
                    setMode("login");
                    setFormData((prev) => ({ ...prev, password: "", confirmPassword: "", name: "" }));
                    setSuccessMsg("");
                }, 1500);
            }
        } catch {
            setServerError("Unable to connect to server. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    // Backdrop click
    const handleBackdropClick = (e) => {
        if (modalRef.current && !modalRef.current.contains(e.target)) {
            onClose();
        }
    };

    // ─── Password Strength ──────────────────────────
    const strength = getStrength(formData.password);

    // ─── Render ──────────────────────────────────────
    return (
        <div
            className={`auth-backdrop ${isOpen ? "open" : ""}`}
            onClick={handleBackdropClick}
            aria-hidden={!isOpen}
        >
            <div className="auth-modal" ref={modalRef} role="dialog" aria-modal="true">
                {/* Close */}
                <button className="auth-close" onClick={onClose} aria-label="Close" type="button">
                    ✕
                </button>

                {/* Header */}
                <div className="auth-header">
                    <h2>{isLogin ? "Welcome Back" : "Create Account"}</h2>
                    <p>
                        {isLogin
                            ? "Sign in to continue your journey"
                            : "Join HireIQ and supercharge your career"}
                    </p>
                </div>

                {/* Messages */}
                {successMsg && <div className="auth-success">{successMsg}</div>}
                {serverError && <div className="auth-error-msg">{serverError}</div>}

                {/* Form */}
                <form className="auth-form" onSubmit={handleSubmit} noValidate>
                    {/* NAME (signup only) */}
                    {!isLogin && (
                        <div className="auth-field auth-field-animate">
                            <label htmlFor="auth-name">Full Name</label>
                            <div className="auth-input-wrap">
                                <input
                                    id="auth-name"
                                    type="text"
                                    name="name"
                                    placeholder="John Doe"
                                    value={formData.name}
                                    onChange={handleChange}
                                    autoComplete="name"
                                    className={errors.name ? "input-error" : formData.name.trim().length >= 2 ? "input-success" : ""}
                                />
                            </div>
                            {errors.name && <p className="auth-field-error">⚠ {errors.name}</p>}
                        </div>
                    )}

                    {/* EMAIL */}
                    <div className="auth-field">
                        <label htmlFor="auth-email">Email Address</label>
                        <div className="auth-input-wrap">
                            <input
                                id="auth-email"
                                type="email"
                                name="email"
                                placeholder="you@example.com"
                                value={formData.email}
                                onChange={handleChange}
                                autoComplete="email"
                                className={errors.email ? "input-error" : EMAIL_REGEX.test(formData.email) ? "input-success" : ""}
                            />
                        </div>
                        {errors.email && <p className="auth-field-error">⚠ {errors.email}</p>}
                    </div>

                    {/* PASSWORD */}
                    <div className="auth-field">
                        <label htmlFor="auth-password">Password</label>
                        <div className="auth-input-wrap">
                            <input
                                id="auth-password"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                placeholder="••••••••"
                                value={formData.password}
                                onChange={handleChange}
                                autoComplete={isLogin ? "current-password" : "new-password"}
                                className={errors.password ? "input-error" : ""}
                            />
                            <button
                                type="button"
                                className="auth-pw-toggle"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                tabIndex={-1}
                            >
                                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                            </button>
                        </div>
                        {errors.password && <p className="auth-field-error">⚠ {errors.password}</p>}

                        {/* Strength meter (signup) */}
                        {!isLogin && formData.password && (
                            <div className="auth-strength">
                                <div className="auth-strength-bars">
                                    {[1, 2, 3, 4].map((i) => (
                                        <div
                                            key={i}
                                            className={`auth-strength-bar ${i <= strength.level
                                                    ? `filled ${STRENGTH_CLASS[strength.level]}`
                                                    : ""
                                                }`}
                                        />
                                    ))}
                                </div>
                                <span className={`auth-strength-label ${STRENGTH_CLASS[strength.level]}`}>
                                    {strength.label}
                                </span>
                                <div className="auth-pw-requirements">
                                    {PW_REQUIREMENTS.map((r) => (
                                        <span
                                            key={r.key}
                                            className={`auth-pw-req ${r.test(formData.password) ? "met" : ""}`}
                                        >
                                            <span className="auth-pw-req-icon">
                                                {r.test(formData.password) ? "✓" : "○"}
                                            </span>
                                            {r.label}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* CONFIRM PASSWORD (signup) */}
                    {!isLogin && (
                        <div className="auth-field auth-field-animate">
                            <label htmlFor="auth-confirm">Confirm Password</label>
                            <div className="auth-input-wrap">
                                <input
                                    id="auth-confirm"
                                    type={showConfirm ? "text" : "password"}
                                    name="confirmPassword"
                                    placeholder="••••••••"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    className={
                                        errors.confirmPassword
                                            ? "input-error"
                                            : formData.confirmPassword &&
                                                formData.confirmPassword === formData.password
                                                ? "input-success"
                                                : ""
                                    }
                                />
                                <button
                                    type="button"
                                    className="auth-pw-toggle"
                                    onClick={() => setShowConfirm((v) => !v)}
                                    aria-label={showConfirm ? "Hide password" : "Show password"}
                                    tabIndex={-1}
                                >
                                    {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                                </button>
                            </div>
                            {errors.confirmPassword && (
                                <p className="auth-field-error">⚠ {errors.confirmPassword}</p>
                            )}
                        </div>
                    )}

                    {/* SUBMIT */}
                    <button
                        type="submit"
                        className="auth-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting && <span className="auth-spinner" />}
                        {isSubmitting
                            ? isLogin
                                ? "Signing In…"
                                : "Creating Account…"
                            : isLogin
                                ? "Sign In"
                                : "Create Account"}
                    </button>
                </form>

                {/* DIVIDER */}
                <div className="auth-divider">
                    <div className="auth-divider-line" />
                    <span>or</span>
                    <div className="auth-divider-line" />
                </div>

                {/* TOGGLE */}
                <div className="auth-toggle">
                    <p>
                        {isLogin ? "Don't have an account?" : "Already have an account?"}
                        <button type="button" className="auth-toggle-btn" onClick={switchMode}>
                            {isLogin ? "Sign Up" : "Sign In"}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AuthModal;
