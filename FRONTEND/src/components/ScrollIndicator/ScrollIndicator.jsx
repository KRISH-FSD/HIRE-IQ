import { useState, useEffect } from 'react';
import './ScrollIndicator.css';

const ScrollIndicator = ({ dotsCount = 5 }) => {
  const [activeDot, setActiveDot] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const windowHeight = document.documentElement.scrollHeight - window.innerHeight;
      const totalScroll = window.scrollY;
      
      if (windowHeight <= 0) {
        setActiveDot(0);
        return;
      }

      let progress = totalScroll / windowHeight;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1;

      // Calculate which dot should be active based on progress
      // progress goes from 0 to 1.
      // E.g. for 5 dots: intervals are [0, 0.25, 0.5, 0.75, 1] mapped to closest dot
      const index = Math.round(progress * (dotsCount - 1));
      setActiveDot(index);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // Initial check

    return () => window.removeEventListener('scroll', handleScroll);
  }, [dotsCount]);

  return (
    <div className="global-scroll-indicator">
      <div className="dots-container">
        {Array.from({ length: dotsCount }).map((_, idx) => (
          <div 
            key={idx} 
            className={`scroll-dot ${idx === activeDot ? 'active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
};

export default ScrollIndicator;
