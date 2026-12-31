import React, { createContext, useContext, useEffect } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
    const isLightMode = true;

    useEffect(() => {
        document.body.classList.add("light-mode");
        localStorage.setItem("theme", "light");
    }, []);

    const toggleTheme = () => {};
    const setIsLightMode = () => {};

    return (
        <ThemeContext.Provider value={{ isLightMode, toggleTheme, setIsLightMode }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }
    return context;
};
