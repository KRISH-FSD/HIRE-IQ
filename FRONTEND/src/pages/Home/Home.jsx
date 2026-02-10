import { Link } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import "./Home.css";
import heroImg from "../../assets/images/current-hero.png";
const Home = () => {
  return (
    <>
      <Navbar></Navbar>
      <section className="hero-page">

        <div className="hero">
          {/* Top badges */}
          <div className="hero-badges">
            <span className="badge badge-yellow">Interview</span>
            <span className="badge badge-purple">Analysis</span>
            <span className="badge badge-blue">Get result</span>
          </div>

          {/* Heading */}
          <h1 className="hero-title">
            Your Career, <br />
            <span className="gradient-text">Powered by AI</span>
          </h1>

          {/* Subtitle */}
          <p className="hero-subtitle">
            Generate insights with depth and scale using AI-interviewers
          </p>

          {/* CTA buttons */}
          <div className="hero-actions">
            <Link to="/ats"><button className="primary-btn">Get Started</button></Link>
            <button className="secondary-btn">Request a Demo</button>
          </div>
        </div>

        <div className="hero-img"><img src={heroImg} alt="Hero Image" /></div>
      </section>
      <div class="hero-glow"></div>

    </>

  );
};

export default Home;
