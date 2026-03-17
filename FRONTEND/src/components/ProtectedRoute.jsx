import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * A wrapper component that protects routes.
 * If the user is unauthenticated, it shows a blurred/locked state of the page
 * and provides a button to redirect to the login page.
 */
const ProtectedRoute = ({ children }) => {
    const { isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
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
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xl p-6">
                    {/* Refined Single Card - Solid and Clean */}
                    <div className="auth-protection-card bg-[var(--bg-card)] p-10 rounded-[40px] border border-[var(--glass-border)] shadow-[0_0_100px_rgba(0,0,0,0.5)] max-w-md w-full text-center animate-in fade-in zoom-in duration-500 relative overflow-hidden">
                        
                        {/* Premium Theme Overrides */}
                        <style dangerouslySetInnerHTML={{ __html: `
                            .light-mode .auth-protection-card {
                                background: #ffffff !important;
                                border-color: rgba(0,0,0,0.05) !important;
                                shadow: 0 40px 80px rgba(0,0,0,0.1) !important;
                            }
                            /* Ensure dark mode card is deep and solid */
                            .auth-protection-card {
                                background: #1e293b; /* Fallback deep slate */
                                background: var(--bg-card);
                                backdrop-filter: none !important; /* Remove blur on card to prevent collision */
                            }
                        `}} />
                        
                        {/* Elegant Top Border */}
                        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-transparent via-[var(--primary)] to-transparent opacity-60"></div>

                        <div className="mb-8 inline-flex p-6 rounded-[32px] bg-[var(--primary-glow)] text-[var(--primary)] shadow-inner transform -rotate-3 hover:rotate-0 transition-transform duration-300">
                            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                        </div>
                        
                        <h2 className="text-3xl font-black text-[var(--text-main)] mb-4 tracking-tight leading-tight">Access Restricted</h2>
                        <p className="text-[var(--text-muted)] mb-10 leading-relaxed font-semibold text-lg">
                            Sign in to unlock this professional tool and advance your career today.
                        </p>
                        
                        <div className="flex flex-col gap-4">
                            <button 
                                onClick={() => navigate('/login', { state: { from: location } })}
                                className="group relative w-full py-4 px-6 bg-[var(--primary)] hover:bg-[#6d28d9] text-white font-black rounded-2xl transition-all shadow-xl shadow-[var(--primary-glow)] aktive:scale-[0.97] overflow-hidden"
                            >
                                <span className="relative z-10">Sign In / Sign Up</span>
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                            </button>
                            <button 
                                onClick={() => navigate('/')}
                                className="py-2.5 text-[var(--text-muted)] hover:text-[var(--primary)] text-sm font-bold transition-all hover:tracking-widest uppercase opacity-70 hover:opacity-100"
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
