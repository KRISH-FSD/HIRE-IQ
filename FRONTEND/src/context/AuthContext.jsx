import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

// Parse JWT payload without a library
const parseJwt = (token) => {
    try {
        const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64));
    } catch {
        return null;
    }
};

const isTokenExpired = (token) => {
    const payload = parseJwt(token);
    if (!payload || !payload.exp) return true;
    return Date.now() >= payload.exp * 1000;
};

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(null);
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    // On mount — restore session from localStorage
    useEffect(() => {
        const savedToken = localStorage.getItem("hireiq_token");
        const savedUser = localStorage.getItem("hireiq_user");

        if (savedToken && !isTokenExpired(savedToken)) {
            setToken(savedToken);
            setIsAuthenticated(true);
            if (savedUser) {
                try {
                    setUser(JSON.parse(savedUser));
                } catch {
                    setUser(null);
                }
            }
        } else {
            // Token expired or invalid — clean up
            localStorage.removeItem("hireiq_token");
            localStorage.removeItem("hireiq_user");
        }
    }, []);

    const login = ({ token: newToken, user: newUser }) => {
        localStorage.setItem("hireiq_token", newToken);
        if (newUser) localStorage.setItem("hireiq_user", JSON.stringify(newUser));
        setToken(newToken);
        setUser(newUser || null);
        setIsAuthenticated(true);
    };

    const logout = () => {
        localStorage.removeItem("hireiq_token");
        localStorage.removeItem("hireiq_user");
        setToken(null);
        setUser(null);
        setIsAuthenticated(false);
    };

    return (
        <AuthContext.Provider value={{ token, user, isAuthenticated, login, logout }}>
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
