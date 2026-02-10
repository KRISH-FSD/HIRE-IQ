import { Link } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/images/Logo.png";
const Navbar = () => {
  return (
    <nav className="navbar">
      <div className="logo"><img src={logo} alt="HIRE IQ Logo" /><span style={{ color: "#7c3aed" }}></span> </div>

      {/* <div className="nav-links">
  <a href="#">Home</a>

  <span className="nav-separator">|</span>

  <a href="#">AI Mock Interview</a>
  <span className="nav-separator">|</span>

  <a href="#">ATS Resume Checker</a>

  <span className="nav-separator">|</span>

  <a href="#">AI Tools</a>

  <span className="nav-separator">|</span>

  <a href="#">Dashboard</a>
  <a href="#">Resources</a>
</div> */}
      <div className="nav-links">
        <Link to="/">Home</Link>

        <span className="nav-separator">|</span>

        <a href="#">AI Mock Interview</a>

        <span className="nav-separator">|</span>

        <Link to="/ats">ATS Resume Checker</Link>

        <span className="nav-separator">|</span>

        {/* AI TOOLS DROPDOWN */}
        <div className="dropdown">
          <span className="dropdown-toggle">
            AI Tools ▾
          </span>

          <div className="dropdown-menu">
            <a href="#">Fake Job Detection</a>
            <a href="#">AI Roadmap Generator</a>
            <a href="#">Skill Gap Analysis</a>
          </div>
        </div>

        <span className="nav-separator">|</span>

        <a href="#">Dashboard</a>
        <a href="#">Resources</a>
      </div>
      <div><button className="focus-btn">
        <span>Log In</span>
      </button>
        <button className="sign-btn">
          <span>Sign Up</span>
        </button></div>

    </nav>
  );
};

export default Navbar;
