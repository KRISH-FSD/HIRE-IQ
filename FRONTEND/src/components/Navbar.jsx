import { useState, useEffect } from 'react';
import './Navbar.css';

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  return (
    <nav className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`} id="main-navbar">
      <div className="navbar__container">
        {/* Logo */}
        <a href="/" className="navbar__logo" id="navbar-logo">
          <div className="navbar__logo-icon">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="28" height="28" rx="8" fill="url(#logo-gradient)"/>
              <path d="M8 10H20M8 14H16M8 18H12" stroke="white" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="20" cy="18" r="3" stroke="white" strokeWidth="2"/>
              <path d="M22 20L24 22" stroke="white" strokeWidth="2" strokeLinecap="round"/>
              <defs>
                <linearGradient id="logo-gradient" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#6C5CE7"/>
                  <stop offset="1" stopColor="#A855F7"/>
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span className="navbar__logo-text">Testing<span className="navbar__logo-accent">Hire</span></span>
        </a>

        {/* Desktop Navigation Links */}
        <ul className="navbar__links" id="navbar-links">
          <li><a href="#features" className="navbar__link">Features</a></li>
          <li><a href="#how-it-works" className="navbar__link">How it Works</a></li>
          <li><a href="#pricing" className="navbar__link">Pricing</a></li>
          <li><a href="#about" className="navbar__link">About</a></li>
          <li><a href="#contact" className="navbar__link">Contact</a></li>
        </ul>

        {/* CTA Buttons */}
        <div className="navbar__actions" id="navbar-actions">
          <a href="#login" className="navbar__btn navbar__btn--ghost" id="login-btn">Log In</a>
          <a href="#signup" className="navbar__btn navbar__btn--primary" id="signup-btn">
            Get Started
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3 8H13M13 8L9 4M13 8L9 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </a>
        </div>

        {/* Mobile Hamburger */}
        <button
          className={`navbar__hamburger ${mobileMenuOpen ? 'navbar__hamburger--active' : ''}`}
          onClick={toggleMobileMenu}
          aria-label="Toggle menu"
          id="mobile-menu-toggle"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      {/* Mobile Menu */}
      <div className={`navbar__mobile-menu ${mobileMenuOpen ? 'navbar__mobile-menu--open' : ''}`} id="mobile-menu">
        <ul className="navbar__mobile-links">
          <li><a href="#features" className="navbar__mobile-link" onClick={() => setMobileMenuOpen(false)}>Features</a></li>
          <li><a href="#how-it-works" className="navbar__mobile-link" onClick={() => setMobileMenuOpen(false)}>How it Works</a></li>
          <li><a href="#pricing" className="navbar__mobile-link" onClick={() => setMobileMenuOpen(false)}>Pricing</a></li>
          <li><a href="#about" className="navbar__mobile-link" onClick={() => setMobileMenuOpen(false)}>About</a></li>
          <li><a href="#contact" className="navbar__mobile-link" onClick={() => setMobileMenuOpen(false)}>Contact</a></li>
        </ul>
        <div className="navbar__mobile-actions">
          <a href="#login" className="navbar__btn navbar__btn--ghost navbar__btn--full">Log In</a>
          <a href="#signup" className="navbar__btn navbar__btn--primary navbar__btn--full">Get Started</a>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
