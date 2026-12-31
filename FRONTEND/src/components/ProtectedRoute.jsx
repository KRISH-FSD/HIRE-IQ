import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * A wrapper component that protects routes.
 * If the user is unauthenticated, it shows a blurred/locked state of the page
 * and provides buttons to sign in or continue with a unique temporary guest session.
 */
const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, isLoading, loginAsGuest } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [guestLoading, setGuestLoading] = useState(false);
    const [guestError, setGuestError] = useState("");

    const handleGuestAccess = async () => {
        setGuestLoading(true);
        setGuestError("");
        try {
            await loginAsGuest();
        } catch (err) {
            setGuestError(err.response?.data?.message || "Could not start guest session. Please try again.");
        } finally {
            setGuestLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-600"></div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <>
                {/* Blurred backdrop of what would be the page */}
                <div style={{ filter: 'blur(8px)', pointerEvents: 'none', userSelect: 'none' }}>
                    {children}
                </div>

                {/* Restricted Overlay */}
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/20 backdrop-blur-xl p-6">
                    {/* Refined Single Card - Light & Clean */}
                    <div className="auth-protection-card bg-white p-10 rounded-[40px] border border-slate-200 shadow-[0_40px_80px_rgba(15,23,42,0.12)] max-w-md w-full text-center animate-in fade-in zoom-in duration-500 relative overflow-hidden">

                        {/* Elegant Top Border */}
                        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-transparent via-[var(--primary)] to-transparent opacity-60"></div>

                        <div className="mb-8 inline-flex p-6 rounded-[32px] bg-[var(--primary-glow)] text-[var(--primary)] shadow-inner transform -rotate-3 hover:rotate-0 transition-transform duration-300">
                            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                        </div>

                        <h2 className="text-3xl font-black text-slate-900 mb-4 tracking-tight leading-tight">Access Restricted</h2>
                        <p className="text-slate-600 mb-8 leading-relaxed font-semibold text-lg">
                            Sign in or jump in with a unique temporary guest session to use this tool.
                        </p>

                        {guestError && (
                            <p className="text-rose-600 text-sm font-semibold mb-4">{guestError}</p>
                        )}

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={handleGuestAccess}
                                disabled={guestLoading}
                                className="group relative w-full py-4 px-6 bg-[var(--primary)] hover:bg-[#5b21b6] text-white font-black rounded-2xl transition-all shadow-xl shadow-[var(--primary-glow)] active:scale-[0.97] overflow-hidden disabled:opacity-70"
                            >
                                <span className="relative z-10">
                                    {guestLoading ? "Starting Guest Session..." : "Continue as Guest (Temporary)"}
                                </span>
                            </button>
                            <button
                                onClick={() => navigate('/login', { state: { from: location } })}
                                className="w-full py-3.5 px-6 bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold rounded-2xl border border-slate-200 transition-all"
                            >
                                Sign In / Sign Up
                            </button>
                            <button
                                onClick={() => navigate('/')}
                                className="py-2.5 text-slate-500 hover:text-[var(--primary)] text-sm font-bold transition-all hover:tracking-widest uppercase"
                            >
                                Back to Home
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    return children;
};

export default ProtectedRoute;
