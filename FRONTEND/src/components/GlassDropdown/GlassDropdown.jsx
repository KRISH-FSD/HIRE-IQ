import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import './GlassDropdown.css';

const GlassDropdown = ({ icon: Icon, options, value, onChange, name, placeholder = "Select option" }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (val) => {
        onChange({ target: { name, value: val } });
        setIsOpen(false);
    };

    return (
        <div className="glass-dropdown-container" ref={dropdownRef}>
            <div 
                className={`glass-dropdown-header ${isOpen ? 'open' : ''}`} 
                onClick={() => setIsOpen(!isOpen)}
            >
                <div className="glass-dropdown-left">
                    {Icon && <Icon size={16} className="glass-dropdown-icon" />}
                    <span className={`glass-dropdown-value ${!value ? 'placeholder' : ''}`}>
                        {value || placeholder}
                    </span>
                </div>
                {isOpen ? <ChevronUp size={16} className="glass-dropdown-arrow" /> : <ChevronDown size={16} className="glass-dropdown-arrow" />}
            </div>
            
            {isOpen && (
                <div className="glass-dropdown-list">
                    {options.map((opt) => (
                        <div 
                            key={opt} 
                            className={`glass-dropdown-item ${value === opt ? 'selected' : ''}`}
                            onClick={() => handleSelect(opt)}
                        >
                            {opt}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default GlassDropdown;
