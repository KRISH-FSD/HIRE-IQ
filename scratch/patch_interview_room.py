import os

file_path = r"e:\MINI PROJECT\HIREIQ\FRONTEND\src\pages\MockInterview\InterviewRoom.jsx"

with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

# Insert COACHING_RULES
new_lines = []
for line in lines:
    new_lines.append(line)
    if 'import "./InterviewRoom.css";' in line:
        new_lines.append("\nconst COACHING_INTERVAL_MS = 4000;\n")
        new_lines.append("const COACHING_RULES = [\n")
        new_lines.append('    {\n        id: "confidence",\n        title: "Confidence",\n        icon: <User size={14} />,\n        metrics: ["liveConfidence"],\n        getTip: (val) => {\n            if (val < 40) return { text: "Sit up straight and take a deep breath. You\'ve got this!", level: "urgent" };\n            if (val < 70) return { text: "Try to speak with more conviction. You\'re doing well!", level: "info" };\n            return { text: "Great confidence! Keep maintaining this strong presence.", level: "good" };\n        }\n    },\n')
        new_lines.append('    {\n        id: "eye_contact",\n        title: "Engagement",\n        icon: <Eye size={14} />,\n        metrics: ["liveEyeContact"],\n        getTip: (val) => {\n            if (val < 45) return { text: "Try to look directly at the camera lens more often.", level: "urgent" };\n            if (val < 75) return { text: "Good eye contact, but keep it steady.", level: "info" };\n            return { text: "Excellent engagement! You look very focused.", level: "good" };\n        }\n    },\n')
        new_lines.append('    {\n        id: "posture",\n        title: "Body Language",\n        icon: <Target size={14} />,\n        metrics: ["livePosture"],\n        getTip: (val) => {\n            if (val < 50) return { text: "Posture check: Lean slightly forward to show interest.", level: "urgent" };\n            return { text: "Your posture looks professional and engaged.", level: "good" };\n        }\n    },\n')
        new_lines.append('    {\n        id: "speech",\n        title: "Speech Clarity",\n        icon: <Mic size={14} />,\n        metrics: ["liveFillers", "liveWpm"],\n        getTip: (fillers, wpm) => {\n            if (fillers > 4) return { text: "Try to minimize filler words. It\'s okay to pause!", level: "urgent" };\n            if (wpm > 160) return { text: "You\'re speaking a bit fast. Take your time.", level: "info" };\n            if (wpm < 80 && wpm > 0) return { text: "Try to pick up the pace a little bit.", level: "info" };\n            return { text: "Your speaking pace is clear and professional.", level: "good" };\n        }\n    }\n];\n')

with open(file_path, "w", encoding="utf-8") as f:
    f.writelines(new_lines)

print("Rules inserted.")

# Insert UI component
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

ui_code = """
                        </div>

                        {/* ─── Real-time Coaching Cards ─── */}
                        <AnimatePresence mode="wait">
                            {currentTip && isRecording && (
                                <motion.div 
                                    className={`ir-coaching-card ${currentTip.level}`}
                                    key={activeTipIdx}
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                    transition={{ duration: 0.4 }}
                                >
                                    <div className="coaching-card-header">
                                        <div className="coaching-icon">
                                            {currentTip.icon}
                                        </div>
                                        <span className="coaching-label">Live Coach • {currentTip.title}</span>
                                        <div className="coaching-dot"></div>
                                    </div>
                                    <p className="coaching-text">{currentTip.text}</p>
                                    <div className="coaching-progress-track">
                                        <motion.div 
                                            className="coaching-progress-fill"
                                            initial={{ width: "0%" }}
                                            animate={{ width: "100%" }}
                                            transition={{ duration: COACHING_INTERVAL_MS / 1000, ease: "linear" }}
                                        />
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>"""

# Find the end of ir-live-stats
# It's after the Voice & Speech section
# We'll look for the specific pattern of closing divs for ir-live-stats and ir-left
# Actually, let's just find the first occurrence of:
#                                 </div>
#                             </div>
#                         </div>
#                     </div>

search_pattern = """                                </div>
                            </div>
                        </div>
                    </div>"""

if search_pattern in content:
    new_content = content.replace(search_pattern, ui_code, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(new_content)
    print("UI inserted.")
else:
    print("Pattern not found for UI.")
