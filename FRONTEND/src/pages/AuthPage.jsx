import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { 
    ArrowLeft, ArrowRight, Eye, EyeOff, 
    Smile, GraduationCap, ShieldCheck, Mail,
    User, Phone, Lock
} from "lucide-react";
import logo from "../assets/images/Logo.png";
import BackgroundDecorations from "../components/BackgroundDecorations/BackgroundDecorations";
import { useTheme } from "../context/ThemeContext";
import { useGoogleLogin } from "@react-oauth/google";
import "./AuthPage.css";

const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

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

export default function AuthPage() {
    const navigate = useNavigate();
    const { login, isAuthenticated } = useAuth();
    const { isLightMode } = useTheme();

    const [isLogin, setIsLogin] = useState(true);
    const [showOtpStep, setShowOtpStep] = useState(false);
    const [formData, setFormData] = useState({
        first_name: "",
        last_name: "",
        username: "",
        email: "",
        mobile: "",
        password: "",
        confirmPassword: "",
        otp_code: "",
    });

    const [focused, setFocused] = useState(null);
    const [quoteIdx, setQuoteIdx] = useState(0);
    const [fadeIn, setFadeIn] = useState(true);
    const [formVisible, setFormVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // ── Google Login Handler ──────────────────────────────────────
    const handleGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setIsSubmitting(true);
            setErrorMsg("");
            try {
                const res = await api.post("/api/auth/google", { 
                    token: tokenResponse.access_token 
                });
                
                login({ user: res.data.user });
                setSuccessMsg("Logged in with Google!");
                setTimeout(() => navigate("/dashboard"), 1500);
            } catch (err) {
                console.error("Google Auth Error:", err);
                setErrorMsg(err.response?.data?.message || "Google Sign-In failed");
            } finally {
                setIsSubmitting(false);
            }
        },
        onError: () => {
            setErrorMsg("Google login was cancelled or failed.");
        }
    });

    // If already authenticated, redirect to home
    useEffect(() => {
        if (isAuthenticated) {
            navigate("/");
        }
    }, [isAuthenticated, navigate]);

    useEffect(() => {
        setTimeout(() => setFormVisible(true), 100);
    }, []);

    // BUG-06 FIX: Removed nested setTimeout(10000) inside setInterval(10000)
    // Previously doubled the effective interval to 20s and leaked timers on unmount.
    useEffect(() => {
        const timer = setInterval(() => {
            setFadeIn(false);
            setTimeout(() => {
                setQuoteIdx((i) => (i + 1) % QUOTES.length);
                setFadeIn(true);
            }, 400); // short fade-out → swap → fade-in
        }, 10000);
        return () => clearInterval(timer);
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrorMsg("");
    };

    const toggleMode = () => {
        setIsLogin(!isLogin);
        setShowOtpStep(false);
        setFormData({ 
            first_name: "", last_name: "", username: "", email: "", mobile: "", 
            password: "", confirmPassword: "", otp_code: "" 
        });
        setErrorMsg("");
        setSuccessMsg("");
    };

    const validate = () => {
        if (!formData.email.trim()) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Enter a valid email address";

        if (!showOtpStep) {
            if (!formData.password) return "Password is required";
            if (formData.password.length < 8) return "Password must be at least 8 characters";

            if (!isLogin) {
                // Match backend complexity rules exactly — catch errors BEFORE OTP is sent
                if (!/[A-Z]/.test(formData.password)) return "Password must contain an uppercase letter";
                if (!/[a-z]/.test(formData.password)) return "Password must contain a lowercase letter";
                if (!/\d/.test(formData.password)) return "Password must contain a digit";
                if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(formData.password))
                    return "Password must contain a special character";

                if (!formData.first_name.trim()) return "First name is required";
                if (!formData.last_name.trim()) return "Last name is required";
                if (!formData.username.trim()) return "Username is required";
                if (formData.password !== formData.confirmPassword) return "Passwords do not match";
            }
        } else {
            if (!formData.otp_code || formData.otp_code.length !== 6) return "Enter the 6-digit code sent to your email";
        }
        return "";
    };

    const handleRequestOtp = async () => {
        setIsSubmitting(true);
        setErrorMsg("");
        try {
            await api.post("/api/auth/request-otp", { email: formData.email });
            setSuccessMsg("Verification code sent! Please check your email.");
            setShowOtpStep(true);
        } catch (err) {
            setErrorMsg(err.response?.data?.message || "Failed to send OTP. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const err = validate();
        if (err) {
            setErrorMsg(err);
            return;
        }

        // If registering and not yet on OTP step, request OTP first
        if (!isLogin && !showOtpStep) {
            await handleRequestOtp();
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
                    first_name: formData.first_name.trim(),
                    last_name: formData.last_name.trim(),
                    username: formData.username.trim(),
                    email: formData.email.trim(),
                    mobile: formData.mobile.trim(),
                    password: formData.password,
                    otp_code: formData.otp_code,
                };

            const res = await api.post(endpoint, body);
            const data = res.data;

            if (isLogin) {
                setSuccessMsg("Welcome back! Redirecting...");
                setTimeout(() => {
                    login({ user: data.user });
                    navigate("/dashboard");
                }, 1200);
            } else {
                setSuccessMsg("Account created! Switching to login...");
                setTimeout(() => {
                    setIsLogin(true);
                    setShowOtpStep(false);
                    setFormData({ 
                        first_name: "", last_name: "", username: "", email: "", mobile: "", 
                        password: "", confirmPassword: "", otp_code: "" 
                    });
                    setSuccessMsg("");
                    setIsSubmitting(false);
                }, 1500);
            }
        } catch (err) {
            const msg = err.response?.data?.message || "Unable to connect to server. Please try again.";
            setErrorMsg(msg);
            setIsSubmitting(false);
        }
    };

    const quote = QUOTES[quoteIdx];

    return (
        <div className="auth-page">
            <div className="auth-page-container">
                {/* Left Side: Form Panel */}
                <div className="auth-side-form">
                    <div className="auth-form-inner">
                        <Link to="/" className="auth-logo-top">
                            <img src={logo} alt="HireIQ Logo" />
                            <span>HIREIQ</span>
                        </Link>

                        <div className="auth-header-new px-2 mt-0 mb-3 text-center sm:text-left">
                            <h1 className="text-2xl font-bold mb-1">
                                {showOtpStep ? "Verify Account" : isLogin ? "Welcome Back" : "Create Free Account"}
                            </h1>
                            <p className="text-sm text-gray-500">
                                {showOtpStep 
                                    ? `Enter the verification code sent to ${formData.email}.`
                                    : isLogin 
                                    ? "Log in to access your dashboard and tools." 
                                    : "By creating an account, you agree to our Terms and Privacy Policy."}
                            </p>
                        </div>

                        {hasGoogleClientId && !isLogin && !showOtpStep && (
                            <button 
                                type="button" 
                                className="auth-btn-google mb-3" 
                                onClick={() => handleGoogleLogin()}
                                disabled={isSubmitting}
                            >
                                <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" alt="Google" width="18" height="18" />
                                {isSubmitting ? "Processing..." : "Sign up with Google"}
                            </button>
                        )}

                        {hasGoogleClientId && isLogin && !showOtpStep && (
                            <button 
                                type="button" 
                                className="auth-btn-google mb-3" 
                                onClick={() => handleGoogleLogin()}
                                disabled={isSubmitting}
                            >
                                <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" alt="Google" width="18" height="18" />
                                {isSubmitting ? "Processing..." : "Sign in with Google"}
                            </button>
                        )}

                        {hasGoogleClientId && !showOtpStep && (
                            <div className="auth-divider">
                                <span>or</span>
                            </div>
                        )}

                        {errorMsg && <div className="auth-alert-error mb-2">{errorMsg}</div>}
                        {successMsg && <div className="auth-alert-success mb-2">{successMsg}</div>}

                        <form className="auth-form-fields space-y-2" onSubmit={handleSubmit}>
                            {!showOtpStep && (
                                <>
                                    {!isLogin && (
                                        <div className="form-row flex gap-3">
                                            <div className="form-group flex-1">
                                                <label>First Name</label>
                                                <div className="input-with-icon">
                                                    <input
                                                        type="text"
                                                        name="first_name"
                                                        placeholder="First Name"
                                                        value={formData.first_name}
                                                        onChange={handleChange}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                            <div className="form-group flex-1">
                                                <label>Last Name</label>
                                                <div className="input-with-icon">
                                                    <input
                                                        type="text"
                                                        name="last_name"
                                                        placeholder="Last Name"
                                                        value={formData.last_name}
                                                        onChange={handleChange}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {!isLogin && (
                                        <div className="form-row flex gap-3 mt-1">
                                            <div className="form-group flex-1">
                                                <label>Username *</label>
                                                <div className="input-with-icon">
                                                    <User size={16} className="field-icon" />
                                                    <input
                                                        type="text"
                                                        name="username"
                                                        placeholder="username"
                                                        value={formData.username}
                                                        onChange={handleChange}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                            <div className="form-group flex-1">
                                                <label>Phone</label>
                                                <div className="input-with-icon">
                                                    <Phone size={16} className="field-icon" />
                                                    <input
                                                        type="tel"
                                                        name="mobile"
                                                        placeholder="+1 2345678"
                                                        value={formData.mobile}
                                                        onChange={handleChange}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="form-group mt-1">
                                        <label>Email Address *</label>
                                        <div className="input-with-icon">
                                            <Mail size={16} className="field-icon" />
                                            <input
                                                type="email"
                                                name="email"
                                                placeholder="name@email.com"
                                                value={formData.email}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className={`form-row ${!isLogin ? 'flex gap-3' : ''} mt-1`}>
                                        <div className="form-group flex-1">
                                            <label>Password *</label>
                                            <div className="input-with-icon">
                                                <Lock size={16} className="field-icon" />
                                                <input
                                                    type={showPassword ? "text" : "password"}
                                                    name="password"
                                                    placeholder="••••••••"
                                                    value={formData.password}
                                                    onChange={handleChange}
                                                    required
                                                />
                                                <button
                                                    type="button"
                                                    className="field-toggle-btn"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    tabIndex="-1"
                                                >
                                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                                </button>
                                            </div>
                                        </div>

                                        {!isLogin && (
                                            <div className="form-group flex-1">
                                                <label>Confirm *</label>
                                                <div className="input-with-icon">
                                                    <input
                                                        type={showPassword ? "text" : "password"}
                                                        name="confirmPassword"
                                                        placeholder="Repeat password"
                                                        value={formData.confirmPassword}
                                                        onChange={handleChange}
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}

                            {showOtpStep && (
                                <div className="form-group mt-1">
                                    <label>6-Digit Verification Code</label>
                                    <div className="input-with-icon">
                                        <ShieldCheck size={16} className="field-icon" />
                                        <input
                                            type="text"
                                            name="otp_code"
                                            maxLength="6"
                                            value={formData.otp_code}
                                            onChange={handleChange}
                                            className="text-center tracking-[0.5em] font-bold"
                                            placeholder="000000"
                                            required
                                        />
                                    </div>
                                </div>
                            )}

                            <button type="submit" className="auth-btn-primary mt-3" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <span className="spinner-small" />
                                ) : (
                                    <>
                                        {showOtpStep ? "Verify & Register" : isLogin ? "Sign In" : "Create Free Account"}
                                        <ArrowRight size={18} className="ml-2 inline-block" />
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="auth-footer text-center mt-2 p-1">
                            <p className="text-sm text-gray-500">
                                {isLogin ? "New to HireIQ?" : "Already have an account?"}{" "}
                                <button type="button" onClick={toggleMode} className="font-bold text-blue-600 hover:underline">
                                    {isLogin ? "Sign up" : "Sign in"}
                                </button>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Right Side: Artistic Background Panel */}
                <div className="auth-side-visual">
                    <div className="visual-container relative h-full w-full rounded-3xl overflow-hidden shadow-2xl">
                        {/* Background Image - Reference Style */}
                        <div 
                            className="absolute inset-0 bg-cover bg-center"
                            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1620207418302-439b387441b0?q=80&w=2567&auto=format&fit=crop')" }}
                        ></div>
                        <div className="absolute inset-0 bg-black/20"></div>

                        {/* Top Left Icon */}
                        <div className="absolute top-6 left-6 text-white/80 hover:text-white transition-colors cursor-pointer">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
                            </svg>
                        </div>

                        {/* Floating Prompt Box Overlay */}
                        <div className="absolute bottom-10 left-12 right-12 z-10 flex flex-col items-center">
                            <div className="prompt-overlay-box w-full max-w-lg bg-white/95 backdrop-blur-md rounded-3xl p-6 shadow-2xl">
                                <p className="text-gray-800 font-medium mb-6">
                                    A surreal image of a professional navigating a vast salt flat under a deep teal sky, representing the journey of career discovery with AI.
                                </p>
                                
                                <div className="flex items-center justify-between">
                                    <div className="flex gap-2">
                                        <button className="h-10 w-10 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-500 transition-colors">
                                            <span className="text-xl leading-none">+</span>
                                        </button>
                                        <button className="h-10 px-4 flex items-center gap-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-medium transition-colors">
                                            <svg className="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                            </svg>
                                            Inspiration
                                            <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                    </div>
                                    
                                    <div className="flex items-center gap-4">
                                        <button className="flex items-center gap-2 text-gray-700 font-medium hover:text-black">
                                            HireIQ 2.0
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        <button className="text-gray-400 hover:text-gray-600">
                                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                            </svg>
                                        </button>
                                        <button className="h-10 w-10 flex items-center justify-center rounded-xl bg-gray-900 text-white hover:bg-black transition-colors" type="button">
                                            <ArrowRight size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                            
                            <p className="mt-4 text-white/80 text-sm font-medium drop-shadow-md">
                                Try HireIQ 2.0 for free
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}