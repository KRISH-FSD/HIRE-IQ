import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/images/Logo.png";
import { useAuth } from "../../context/AuthContext";
import {
  ShieldCheck,
  Map,
  BarChart3,
  FileText,
  Mic2,
  Sun,
  Moon,
  Layout,
  User,
  LogOut,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const Navbar = ({ hideTop = false }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isLightMode, toggleTheme } = useTheme();
  const navRef = useRef(null);
  const location = useLocation();

  const { isAuthenticated, user, logout } = useAuth();
  const displayName = user?.name || user?.first_name || user?.username || "Login";
  const profileImage = "/users/profile.png";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setMenuOpen(false);
        setUserMenuOpen(false);
        setMobileToolsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const closeMobileMenu = () => {
    setMenuOpen(false);
    setUserMenuOpen(false);
    setMobileToolsOpen(false);
  };

  const handleLogout = () => {
    closeMobileMenu();
    logout();
  };

  const isActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <>
      {!hideTop && (
        <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`} ref={navRef}>
          <div className="nav-shell-left">
            <button className="theme-toggle-btn desktop-theme-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {isLightMode ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>

          <div className="nav-shell-center">
            <div className="nav-primary-switch" role="navigation" aria-label="Primary navigation">
              <Link
                to="/roadmap"
                className={`nav-primary-link ${isActive("/roadmap") ? "active" : ""}`}
                onClick={closeMobileMenu}
              >
                ROADMAP GENERATOR
              </Link>
              <Link
                to="/ats"
                className={`nav-primary-link ${isActive("/ats") ? "active" : ""}`}
                onClick={closeMobileMenu}
              >
                ATS RESUME
              </Link>
              <Link
                to="/"
                className={`nav-primary-logo ${isActive("/") ? "active" : ""}`}
                onClick={closeMobileMenu}
                aria-label="Hire IQ home"
              >
                <img src={logo} alt="HIRE IQ" />
              </Link>
              <Link
                to="/interview"
                className={`nav-primary-link ${isActive("/interview") ? "active" : ""}`}
                onClick={closeMobileMenu}
              >
                MOCK INTERVIEW
              </Link>
              <Link
                to="/fake-job-detector"
                className={`nav-primary-link ${isActive("/fake-job-detector") ? "active" : ""}`}
                onClick={closeMobileMenu}
              >
                FAKE JOB DETECTION
              </Link>
            </div>
          </div>

          <div className="nav-right">
            <div className="nav-desktop-menu">
              <div className={`nav-account-pill ${userMenuOpen ? "open" : ""}`}>
                <button
                  className="nav-account-trigger"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-label={isAuthenticated ? "Open user menu" : "Open login menu"}
                >
                  <span className="nav-account-name">{displayName}</span>
                  <span className="nav-account-icon">
                    {isAuthenticated ? <img src={profileImage} alt="" /> : <User size={15} />}
                  </span>
                </button>

                {isAuthenticated && (
                  <button className="nav-logout-icon-btn" onClick={handleLogout} aria-label="Logout">
                    <LogOut size={15} />
                  </button>
                )}
              </div>

              <div className={`nav-desktop-dropdown ${userMenuOpen ? "open" : ""}`}>
                <Link to="/" className="nav-desktop-item" onClick={closeMobileMenu}>
                  <span className="nav-desktop-item-icon">
                    <Layout size={16} />
                  </span>
                  <span>Home</span>
                </Link>

                {isAuthenticated && (
                  <Link to="/dashboard" className="nav-desktop-item" onClick={closeMobileMenu}>
                    <span className="nav-desktop-item-icon">
                      <User size={16} />
                    </span>
                    <span>Dashboard</span>
                  </Link>
                )}

                <Link to="/roadmap" className="nav-desktop-item" onClick={closeMobileMenu}>
                  <span className="nav-desktop-item-icon">
                    <Map size={16} />
                  </span>
                  <span>AI Roadmap</span>
                </Link>

                <Link to="/fake-job-detector" className="nav-desktop-item" onClick={closeMobileMenu}>
                  <span className="nav-desktop-item-icon">
                    <ShieldCheck size={16} />
                  </span>
                  <span>Fake Job Detector</span>
                </Link>

                {isAuthenticated ? (
                  <button className="nav-desktop-item nav-desktop-item-button nav-desktop-item-accent" onClick={handleLogout}>
                    <span className="nav-desktop-item-icon">
                      <LogOut size={16} />
                    </span>
                    <span>Logout</span>
                  </button>
                ) : (
                  <Link to="/login" className="nav-desktop-item nav-desktop-item-accent" onClick={closeMobileMenu}>
                    <span className="nav-desktop-item-icon">
                      <User size={16} />
                    </span>
                    <span>Login</span>
                  </Link>
                )}
              </div>
            </div>
          </div>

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

              <div className={`nav-dropdown ${mobileToolsOpen ? "mobile-open" : ""}`}>
                <button
                  className="nav-link nav-dropdown-trigger"
                  onClick={() => setMobileToolsOpen((prev) => !prev)}
                >
                  AI Tools
                  <svg width="10" height="6" viewBox="0 0 10 6" className={`dropdown-chevron ${mobileToolsOpen ? "rotated" : ""}`}>
                    <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  </svg>
                </button>
                <div className="nav-dropdown-panel">
                  <Link to="/fake-job-detector" className="dropdown-item" onClick={closeMobileMenu}>
                    <span className="dropdown-item-icon"><ShieldCheck size={18} /></span>
                    <div>
                      <span className="dropdown-item-title">Fake Job Detection</span>
                      <span className="dropdown-item-desc">Verify job post authenticity</span>
                    </div>
                  </Link>
                  <Link to="/roadmap" className="dropdown-item" onClick={closeMobileMenu}>
                    <span className="dropdown-item-icon"><Map size={18} /></span>
                    <div>
                      <span className="dropdown-item-title">AI Roadmap</span>
                      <span className="dropdown-item-desc">Personalized career roadmaps</span>
                    </div>
                  </Link>
                  <a href="#" className="dropdown-item" onClick={closeMobileMenu}>
                    <span className="dropdown-item-icon"><BarChart3 size={18} /></span>
                    <div>
                      <span className="dropdown-item-title">Skill Gap Analysis</span>
                      <span className="dropdown-item-desc">Identify missing skills</span>
                    </div>
                  </a>
                </div>
              </div>
            </div>

            <div className="nav-auth-mobile">
              <button className="theme-toggle-btn mobile-theme-btn" onClick={toggleTheme} aria-label="Toggle theme">
                {isLightMode ? <Moon size={20} /> : <Sun size={20} />}
                <span>{isLightMode ? "Dark Mode" : "Light Mode"}</span>
              </button>
              <div className="nav-divider"></div>
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" className="nav-user-info" onClick={closeMobileMenu}>
                    <span className="nav-user-avatar">
                      <img src={profileImage} alt="" />
                    </span>
                    <div className="flex flex-col">
                      <span className="nav-user-name">{displayName}</span>
                      <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider">View Dashboard</span>
                    </div>
                  </Link>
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

          <button
            className={`nav-hamburger ${menuOpen ? "active" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <span className="hb-line hb-1" />
            <span className="hb-line hb-2" />
            <span className="hb-line hb-3" />
          </button>

          {menuOpen && <div className="nav-backdrop" onClick={closeMobileMenu} />}
        </nav>
      )}

      <div className="nav-dock">
        <Link to="/ats" className={`dock-link ${isActive("/ats") ? "active" : ""}`}>
          <span className="dock-link-icon"><FileText size={20} /></span>
          <span className="dock-link-text">ATS Analyzer</span>
        </Link>

        <Link to="/interview" className={`dock-link ${isActive("/interview") ? "active" : ""}`}>
          <span className="dock-link-icon"><Mic2 size={20} /></span>
          <span className="dock-link-text">Mock Interview</span>
        </Link>

        <Link to="/fake-job-detector" className={`dock-link ${isActive("/fake-job-detector") ? "active" : ""}`}>
          <span className="dock-link-icon"><ShieldCheck size={20} /></span>
          <span className="dock-link-text">Fake Job Detector</span>
        </Link>
        <Link to="/roadmap" className={`dock-link ${isActive("/roadmap") ? "active" : ""}`}>
          <span className="dock-link-icon"><Map size={20} /></span>
          <span className="dock-link-text">AI Roadmap</span>
        </Link>
        {isAuthenticated && (
          <Link to="/dashboard" className={`dock-link ${isActive("/dashboard") ? "active" : ""}`}>
            <span className="dock-link-icon"><Layout size={20} /></span>
            <span className="dock-link-text">Dashboard</span>
          </Link>
        )}
      </div>
    </>
  );
};

export default Navbar;
