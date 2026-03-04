import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/images/Logo.png";
import AuthModal from "../AuthModal/AuthModal";
import { useAuth } from "../../context/AuthContext";

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const location = useLocation();

  const { isAuthenticated, user, login, logout } = useAuth();

  // Detect scroll for enhanced glass effect
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const isActive = (path) => location.pathname === path;

  return (
    <>
      <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`} ref={navRef}>
        {/* Logo */}
        <Link to="/" className="nav-logo" onClick={closeMobileMenu}>
          <img src={logo} alt="HIRE IQ" />
          <span className="nav-logo-text">HIRE<span className="nav-logo-accent">IQ</span></span>
        </Link>

        {/* Center nav links (desktop) */}
        <div className={`nav-center ${menuOpen ? "open" : ""}`}>
          <div className="nav-links">
            <Link to="/" className={`nav-link ${isActive("/") ? "active" : ""}`} onClick={closeMobileMenu}>
              Home
            </Link>
            <Link to="/interview" className={`nav-link ${isActive("/interview") ? "active" : ""}`} onClick={closeMobileMenu}>
              Mock Interview
            </Link>
            <Link to="/ats" className={`nav-link ${isActive("/ats") ? "active" : ""}`} onClick={closeMobileMenu}>
              ATS Analyzer
            </Link>

            {/* AI Tools Dropdown */}
            <div className={`nav-dropdown ${dropdownOpen ? "mobile-open" : ""}`}>
              <button
                className="nav-link nav-dropdown-trigger"
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                AI Tools
                <svg width="10" height="6" viewBox="0 0 10 6" className={`dropdown-chevron ${dropdownOpen ? "rotated" : ""}`}>
                  <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                </svg>
              </button>
              <div className="nav-dropdown-panel">
                <a href="#" className="dropdown-item" onClick={closeMobileMenu}>
                  <span className="dropdown-item-icon">🛡️</span>
                  <div>
                    <span className="dropdown-item-title">Fake Job Detection</span>
                    <span className="dropdown-item-desc">Verify job post authenticity</span>
                  </div>
                </a>
                <a href="#" className="dropdown-item" onClick={closeMobileMenu}>
                  <span className="dropdown-item-icon">🗺️</span>
                  <div>
                    <span className="dropdown-item-title">AI Roadmap Generator</span>
                    <span className="dropdown-item-desc">Personalized career roadmaps</span>
                  </div>
                </a>
                <a href="#" className="dropdown-item" onClick={closeMobileMenu}>
                  <span className="dropdown-item-icon">📊</span>
                  <div>
                    <span className="dropdown-item-title">Skill Gap Analysis</span>
                    <span className="dropdown-item-desc">Identify missing skills</span>
                  </div>
                </a>
              </div>
            </div>
          </div>

          {/* Mobile auth (shown only inside slide panel) */}
          <div className="nav-auth-mobile">
            {isAuthenticated ? (
              <>
                <div className="nav-user-info">
                  <span className="nav-user-avatar">
                    {(user?.name || "U").charAt(0).toUpperCase()}
                  </span>
                  <span className="nav-user-name">{user?.name || "User"}</span>
                </div>
                <button className="nav-btn nav-btn-outline" onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <button className="nav-btn nav-btn-ghost" onClick={() => openAuth("login")}>Login</button>
                <button className="nav-btn nav-btn-primary" onClick={() => openAuth("signup")}>Sign Up Free</button>
              </>
            )}
          </div>
        </div>

        {/* Right section (desktop only) */}
        <div className="nav-right">
          {isAuthenticated ? (
            <>
              <div className="nav-user-info">
                <span className="nav-user-avatar">
                  {(user?.name || "U").charAt(0).toUpperCase()}
                </span>
                <span className="nav-user-name">{user?.name || "User"}</span>
              </div>
              <button className="nav-btn nav-btn-outline" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <button className="nav-btn nav-btn-ghost" onClick={() => openAuth("login")}>Login</button>
              <button className="nav-btn nav-btn-primary" onClick={() => openAuth("signup")}>
                Sign Up Free
              </button>
            </>
          )}
        </div>

        {/* Hamburger (mobile) */}
        <button
          className={`nav-hamburger ${menuOpen ? "active" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span className="hb-line hb-1" />
          <span className="hb-line hb-2" />
          <span className="hb-line hb-3" />
        </button>

        {/* Mobile backdrop */}
        {menuOpen && <div className="nav-backdrop" onClick={closeMobileMenu} />}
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
