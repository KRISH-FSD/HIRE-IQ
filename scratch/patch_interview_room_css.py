file_path = r"e:\MINI PROJECT\HIREIQ\FRONTEND\src\pages\MockInterview\InterviewRoom.css"

css_to_append = """
/* ═══════════════════════════════════════════
   REAL-TIME COACHING CARDS
   ═══════════════════════════════════════════ */
.ir-coaching-card {
    background: var(--glass);
    backdrop-filter: blur(28px);
    border: 1px solid var(--glass-border);
    border-radius: 16px;
    padding: 16px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    gap: 10px;
    position: relative;
    overflow: hidden;
    transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    margin-top: 15px;
}

.ir-coaching-card.urgent { border-left: 4px solid #ef4444; }
.ir-coaching-card.info { border-left: 4px solid #3b82f6; }
.ir-coaching-card.good { border-left: 4px solid #10b981; }

.coaching-card-header {
    display: flex;
    align-items: center;
    gap: 10px;
}

.coaching-icon {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(139, 92, 246, 0.1);
    color: #8b5cf6;
}

.ir-coaching-card.urgent .coaching-icon { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
.ir-coaching-card.info .coaching-icon { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.ir-coaching-card.good .coaching-icon { background: rgba(16, 185, 129, 0.1); color: #10b981; }

.coaching-label {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: var(--text-muted);
    flex: 1;
}

.coaching-dot {
    width: 8px;
    height: 8px;
    background: #8b5cf6;
    border-radius: 50%;
    box-shadow: 0 0 10px #8b5cf6;
}

.ir-coaching-card.urgent .coaching-dot { background: #ef4444; box-shadow: 0 0 10px #ef4444; }
.ir-coaching-card.info .coaching-dot { background: #3b82f6; box-shadow: 0 0 10px #3b82f6; }
.ir-coaching-card.good .coaching-dot { background: #10b981; box-shadow: 0 0 10px #10b981; }

.coaching-text {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-main);
    line-height: 1.5;
    margin: 0;
}

.coaching-progress-track {
    width: 100%;
    height: 3px;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 999px;
    overflow: hidden;
    margin-top: 4px;
}

.coaching-progress-fill {
    height: 100%;
    background: #8b5cf6;
    border-radius: 999px;
}

.ir-coaching-card.urgent .coaching-progress-fill { background: #ef4444; }
.ir-coaching-card.info .coaching-progress-fill { background: #3b82f6; }
.ir-coaching-card.good .coaching-progress-fill { background: #10b981; }

/* Light Mode Overrides */
.light-mode .ir-coaching-card {
    background: #ffffff;
    border-color: #f1f5f9;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
}

.light-mode .coaching-text {
    color: #1e293b;
}

.light-mode .coaching-progress-track {
    background: #f1f5f9;
}
"""

with open(file_path, "a", encoding="utf-8") as f:
    f.write(css_to_append)

print("CSS appended.")
