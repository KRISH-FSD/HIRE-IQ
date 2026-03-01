import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/images/Logo.png";
import AuthModal from "../AuthModal/AuthModal";
import { useAuth } from "../../context/AuthContext";

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const navRef = useRef(null);

  const { isAuthenticated, user, login, logout } = useAuth();

  // Close menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setMenuOpen(false);
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  const closeMobileMenu = () => {
    setMenuOpen(false);
    setDropdownOpen(false);
  };

  const openAuth = (mode) => {
    closeMobileMenu();
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (data) => {
    login(data);
  };

  const handleLogout = () => {
    closeMobileMenu();
    logout();
  };

  return (
    <>
      <nav className="navbar" ref={navRef}>
        <div className="logo">
          <img src={logo} alt="HIRE IQ Logo" />
        </div>

        {/* HAMBURGER BUTTON */}
        <button
          className={`hamburger ${menuOpen ? "active" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span className="bar bar-1"></span>
          <span className="bar bar-2"></span>
          <span className="bar bar-3"></span>
        </button>

        {/* BACKDROP for mobile */}
        {menuOpen && <div className="nav-backdrop" onClick={closeMobileMenu} />}

        {/* NAV LINKS + AUTH */}
        <div className={`nav-menu ${menuOpen ? "open" : ""}`}>
          <div className="nav-links">
            <Link to="/" onClick={closeMobileMenu}>Home</Link>
            <span className="nav-separator">|</span>
            <a href="#" onClick={closeMobileMenu}>AI Mock Interview</a>
            <span className="nav-separator">|</span>
            <Link to="/ats" onClick={closeMobileMenu}>ATS Resume Checker</Link>
            <span className="nav-separator">|</span>

            {/* AI TOOLS DROPDOWN */}
            <div className={`dropdown ${dropdownOpen ? "mobile-open" : ""}`}>
              <span
                className="dropdown-toggle"
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                AI Tools ▾
              </span>
              <div className="dropdown-menu">
                <a href="#" onClick={closeMobileMenu}>Fake Job Detection</a>
                <a href="#" onClick={closeMobileMenu}>AI Roadmap Generator</a>
                <a href="#" onClick={closeMobileMenu}>Skill Gap Analysis</a>
              </div>
            </div>

            <span className="nav-separator">|</span>
            <a href="#" onClick={closeMobileMenu}>Dashboard</a>
            <a href="#" onClick={closeMobileMenu}>Resources</a>
          </div>

          <div className="nav-auth">
            {isAuthenticated ? (
              <>
                <div className="nav-user-info">
                  <span className="nav-user-avatar">
                    {(user?.name || "U").charAt(0).toUpperCase()}
                  </span>
                  <span className="nav-user-name">{user?.name || "User"}</span>
                </div>
                <button className="sign-btn" onClick={handleLogout}>
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <button className="focus-btn" onClick={() => openAuth("login")}>
                  <span>Login</span>
                </button>
                <button className="sign-btn" onClick={() => openAuth("signup")}>
                  <span>Sign Up</span>
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* AUTH MODAL */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
        onAuthSuccess={handleAuthSuccess}
      />
    </>
  );
};

export default Navbar;
