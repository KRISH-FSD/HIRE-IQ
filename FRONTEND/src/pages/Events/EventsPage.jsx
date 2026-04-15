import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './EventsPage.css';

const EventsPage = () => {
  const containerRef = useRef(null);

  useEffect(() => {
    // GSAP Animation
    const ctx = gsap.context(() => {
      gsap.from('.event-card', {
        y: 50,
        opacity: 0,
        duration: 0.8,
        stagger: 0.2,
        ease: 'power3.out'
      });
      gsap.from('.events-hero-content', {
        y: -30,
        opacity: 0,
        duration: 1,
        ease: 'power3.out'
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const events = [
    { title: 'Null Void Gateway Maintenance', date: 'April 15, 2026', type: 'Plumber Training' },
    { title: 'XLR8 Speed Trials', date: 'May 02, 2026', type: 'Agility Assessment' },
    { title: 'Omnitrix Calibration Session', date: 'May 10, 2026', type: 'Tech Workshop' },
    { title: 'Incursean Infiltration Simulation', date: 'June 01, 2026', type: 'Combat Drill' },
  ];

  return (
    <div className="events-page-container" ref={containerRef}>
      <div className="events-hero">
        <div className="events-hero-content">
          <h1 className="events-title">OMNI-MATRIX <span className="events-title-accent">SCHEDULED EVENTS</span></h1>
          <p className="events-subtitle">Access your Plumber training missions and assignments.</p>
        </div>
      </div>
      
      <div className="events-grid">
        {events.map((event, index) => (
          <div key={index} className="event-card">
            <div className="event-card-type">{event.type}</div>
            <h3 className="event-card-title">{event.title}</h3>
            <p className="event-card-date">{event.date}</p>
            <button className="event-card-btn">Activate Mission</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default EventsPage;
