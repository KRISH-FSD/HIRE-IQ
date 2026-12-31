import { createContext, useContext, useState, useEffect } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // On mount — check if we have a valid session
    useEffect(() => {
        const checkSession = async () => {
            try {
                // Try to get a new access token via the refresh cookie
                // This also acts as a "Who Am I" check
                const savedUser = localStorage.getItem("hireiq_user");
                if (savedUser) {
                    setUser(JSON.parse(savedUser));
                    setIsAuthenticated(true);
                }
            } catch {
                logout();
            } finally {
                setIsLoading(false);
            }
        };

        checkSession();

        // Listen for global logout events (from API service)
        const handleLogout = () => {
            localStorage.removeItem("hireiq_user");
            setUser(null);
            setIsAuthenticated(false);
        };
        window.addEventListener('auth:logout', handleLogout);
        return () => window.removeEventListener('auth:logout', handleLogout);
    }, []);

    const login = ({ user: newUser }) => {
        if (newUser) localStorage.setItem("hireiq_user", JSON.stringify(newUser));
        setUser(newUser || null);
        setIsAuthenticated(true);
    };

    const loginAsGuest = async () => {
        const res = await api.post("/api/auth/guest");
        const guestUser = res.data?.user || null;
        if (guestUser) localStorage.setItem("hireiq_user", JSON.stringify(guestUser));
        setUser(guestUser);
        setIsAuthenticated(true);
        return guestUser;
    };

    const logout = async () => {
        try {
            await api.post("/api/auth/logout");
        } catch (e) {
            console.error("Logout failed", e);
        } finally {
            localStorage.removeItem("hireiq_user");
            setUser(null);
            setIsAuthenticated(false);
        }
    };

    return (
        <AuthContext.Provider value={{ user, isAuthenticated, isLoading, login, loginAsGuest, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
    return ctx;
};

export default AuthContext;
