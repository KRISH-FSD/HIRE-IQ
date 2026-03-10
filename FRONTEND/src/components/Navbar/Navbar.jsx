import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/images/Logo.png";
import { useAuth } from "../../context/AuthContext";

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const location = useLocation();

  const { isAuthenticated, user, logout } = useAuth();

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

  const handleLogout = () => {
    closeMobileMenu();
    logout();
  };

  const isActive = (path) => location.pathname === path;

  return (
    <>
      {/* ═══════ TOP NAVBAR — Logo + Auth ═══════ */}
      <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`} ref={navRef}>
        {/* Logo */}
        <Link to="/" className="nav-logo" onClick={closeMobileMenu}>
          <img src={logo} alt="HIRE IQ" />
          <span className="nav-logo-text">HIRE<span className="nav-logo-accent"> IQ</span></span>
        </Link>

        {/* Top bar links (desktop) */}
        <div className="nav-top-links">
          <Link to="/" className="nav-home-btn">
            Home
          </Link>
          <Link to="/fake-job-detector" className={`nav-top-link ${isActive("/fake-job-detector") ? "active" : ""}`}>
            Fake Job Detector
          </Link>
          <Link to="/ats" className={`nav-top-link ${isActive("/ats") ? "active" : ""}`}>
            ATS Analyzer
          </Link>
          <Link to="/interview" className={`nav-top-link ${isActive("/interview") ? "active" : ""}`}>
            Mock Interview
          </Link>
          <Link to="/roadmap" className={`nav-top-link ${isActive("/roadmap") ? "active" : ""}`}>
            AI Roadmap
          </Link>
        </div>

        {/* Center nav links — mobile slide panel only */}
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

            {/* AI Tools Dropdown — mobile only */}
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
                <Link to="/fake-job-detector" className="dropdown-item" onClick={closeMobileMenu}>
                  <span className="dropdown-item-icon">🛡️</span>
                  <div>
                    <span className="dropdown-item-title">Fake Job Detection</span>
                    <span className="dropdown-item-desc">Verify job post authenticity</span>
                  </div>
                </Link>
                <Link to="/roadmap" className="dropdown-item" onClick={closeMobileMenu}>
                  <span className="dropdown-item-icon">🗺️</span>
                  <div>
                    <span className="dropdown-item-title">AI Roadmap</span>
                    <span className="dropdown-item-desc">Personalized career roadmaps</span>
                  </div>
                </Link>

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
                <Link to="/login" className="nav-btn nav-btn-ghost" onClick={closeMobileMenu}>Login</Link>
                <Link to="/login" className="nav-btn nav-btn-primary" onClick={closeMobileMenu}>Sign Up Free</Link>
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
              <Link to="/login" className="nav-btn nav-btn-ghost">Login</Link>
              <Link to="/login" className="nav-btn nav-btn-primary">
                Sign Up Free
              </Link>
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

      {/* ═══════ BOTTOM DOCK — iOS Glassmorphism ═══════ */}
      <div className="nav-dock">
        <Link to="/ats" className={`dock-link ${isActive("/ats") ? "active" : ""}`}>
          <span className="dock-link-icon">📄</span>
          <span className="dock-link-text">ATS Analyzer</span>
        </Link>

        <Link to="/interview" className={`dock-link ${isActive("/interview") ? "active" : ""}`}>
          <span className="dock-link-icon">🎤</span>
          <span className="dock-link-text">Mock Interview</span>
        </Link>

        <Link to="/fake-job-detector" className={`dock-link ${isActive("/fake-job-detector") ? "active" : ""}`}>
          <span className="dock-link-icon">🛡️</span>
          <span className="dock-link-text">Fake Job Detector</span>
        </Link>
        <Link to="/roadmap" className={`dock-link ${isActive("/roadmap") ? "active" : ""}`}>
          <span className="dock-link-icon">🗺️</span>
          <span className="dock-link-text">AI Roadmap</span>
        </Link>
      </div>
    </>
  );
};

export default Navbar;
