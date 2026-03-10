import { useState, useEffect } from "react";
import { 
    PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend 
} from "recharts";
import { 
    Target, Cpu, Clock, Calendar, BookOpen, Building2, 
    CircleDollarSign, Home, Laptop, Zap, CheckCircle2, 
    ArrowRight, Map, BarChart3, Brain, ClipboardList,
    Download, RefreshCw, AlertCircle, ExternalLink,
    ChevronDown, ChevronUp, Star, Flame, Trophy
} from "lucide-react";
import "./RoadmapGenerator.css";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";

const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
const TIMELINES = ["3 months", "6 months", "9 months", "12 months"];
const LEARNING_STYLES = ["Project-Based", "Theoretical", "Blended"];
const WORK_TYPES = ["Remote", "Hybrid", "On-site"];

const PRESET_ROLES = [
    { title: "Full Stack Developer", icon: "💻", stack: "MERN" },
    { title: "Data Scientist", icon: "📊", stack: "Python, SQL" },
    { title: "UI/UX Designer", icon: "🎨", stack: "Figma" },
];

export default function RoadmapGenerator() {
    const [loading, setLoading] = useState(false);
    const [generated, setGenerated] = useState(false);
    const [error, setError] = useState(null);
    const [roadmapData, setRoadmapData] = useState(null);
    const [expandedPhase, setExpandedPhase] = useState(null);
    const [activeTab, setActiveTab] = useState("roadmap"); // roadmap, plan, projects, gap

    // Form Stats
    const [formData, setFormData] = useState({
        target_role: "",
        current_skills: "",
        experience_level: "Beginner",
        timeline: "6 months",
        weekly_hours: "10",
        learning_style: "Project-Based",
        target_industry: "Product Companies",
        expected_salary: "10-20 LPA",
        work_type: "Remote",
        tech_stack: ""
    });

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const applyPreset = (role) => {
        setFormData(prev => ({
            ...prev,
            target_role: role.title,
            tech_stack: role.stack
        }));
    };

    const handleGenerate = async () => {
        if (!formData.target_role) {
            setError("Please enter a target role.");
            return;
        }

        setLoading(true);
        setError(null);
        
        try {
            const response = await fetch("http://localhost:5000/api/roadmap/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    current_skills: formData.current_skills.split(",").map(s => s.trim())
                })
            });

            const result = await response.json();
            if (result.success) {
                setRoadmapData(result.data);
                setGenerated(true);
            } else {
                setError(result.error || "Failed to generate roadmap.");
            }
        } catch (err) {
            setError("Connection error. Is the backend running?");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    // Chart Data
    const chartData = roadmapData ? [
        { name: "Known", value: roadmapData.skill_gap.known_percentage, color: "#10B981" },
        { name: "Missing", value: roadmapData.skill_gap.missing_percentage, color: "#EF4444" }
    ] : [];

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="roadmap-page flex-center">
                    <div className="loading-advisor">
                        <div className="advisor-spinner">
                            <Brain className="brain-icon" />
                        </div>
                        <h2>AI Career Advisor is thinking...</h2>
                        <p>Crafting your personalized {formData.target_role} roadmap based on your skills and goals.</p>
                        <div className="loading-steps">
                            <div className="loading-step">Analyzing skill gaps...</div>
                            <div className="loading-step">Fetching market demand...</div>
                            <div className="loading-step">Structuring study plan...</div>
                        </div>
                    </div>
                </div>
                <Footer />
            </>
        );
    }

    return (
        <>
            <Navbar />
            <div className="roadmap-page">
                <div className="roadmap-container large">
                    {/* Header */}
                    {!generated && (
                        <div className="roadmap-header centered">
                            <div className="header-badges">
                                <span className="header-badge pink"><Brain size={14} /> AI career advisor</span>
                                <span className="header-badge purple"><Map size={14} /> precision roadmaps</span>
                            </div>
                            <h1 className="roadmap-title">
                                Navigate Your <span className="gradient-text">Future</span>
                            </h1>
                            <p className="roadmap-subtitle">
                                Our AI calculates your skill gap and builds a high-precision roadmap to your dream role.
                            </p>
                        </div>
                    )}

                    {!generated ? (
                        /* Advanced Input Form */
                        <div className="advisor-form-card">
                            <div className="form-section">
                                <h3 className="form-section-title"><Target size={18} /> Career Goal</h3>
                                <div className="form-grid">
                                    <div className="form-group full">
                                        <label>Target Role</label>
                                        <input 
                                            type="text" 
                                            name="target_role"
                                            placeholder="e.g. Machine Learning Engineer" 
                                            value={formData.target_role}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group full">
                                        <label>Quick Presets</label>
                                        <div className="preset-row">
                                            {PRESET_ROLES.map(role => (
                                                <button 
                                                    key={role.title} 
                                                    className="preset-pill"
                                                    onClick={() => applyPreset(role)}
                                                >
                                                    {role.icon} {role.title}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="form-section">
                                <h3 className="form-section-title"><Cpu size={18} /> Skills & Background</h3>
                                <div className="form-grid">
                                    <div className="form-group full">
                                        <label>Current Skills (comma separated)</label>
                                        <input 
                                            type="text" 
                                            name="current_skills"
                                            placeholder="e.g. Python, SQL, Git" 
                                            value={formData.current_skills}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Experience Level</label>
                                        <select name="experience_level" value={formData.experience_level} onChange={handleInputChange}>
                                            {EXPERIENCE_LEVELS.map(lvl => <option key={lvl} value={lvl}>{lvl}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Timeline</label>
                                        <select name="timeline" value={formData.timeline} onChange={handleInputChange}>
                                            {TIMELINES.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="form-section">
                                <h3 className="form-section-title"><Clock size={18} /> Schedule & Style</h3>
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Weekly Study Time</label>
                                        <input 
                                            type="number" 
                                            name="weekly_hours"
                                            placeholder="Hours per week" 
                                            value={formData.weekly_hours}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Learning Style</label>
                                        <select name="learning_style" value={formData.learning_style} onChange={handleInputChange}>
                                            {LEARNING_STYLES.map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Preferred Stack</label>
                                        <input 
                                            type="text" 
                                            name="tech_stack"
                                            placeholder="e.g. MERN, Java" 
                                            value={formData.tech_stack}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Industry</label>
                                        <input 
                                            type="text" 
                                            name="target_industry"
                                            placeholder="e.g. Fintech, SaaS" 
                                            value={formData.target_industry}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="form-section">
                                <h3 className="form-section-title"><CircleDollarSign size={18} /> Market Preference</h3>
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Expected Salary</label>
                                        <input 
                                            type="text" 
                                            name="expected_salary"
                                            placeholder="e.g. 10-20 LPA" 
                                            value={formData.expected_salary}
                                            onChange={handleInputChange}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Work Type</label>
                                        <select name="work_type" value={formData.work_type} onChange={handleInputChange}>
                                            {WORK_TYPES.map(w => <option key={w} value={w}>{w}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {error && <div className="form-error"><AlertCircle size={16} /> {error}</div>}

                            <button className="ai-generate-btn" onClick={handleGenerate}>
                                <Zap size={18} /> Generate AI Roadmap
                            </button>
                        </div>
                    ) : (
                        /* AI Advisor Result View */
                        <div className="advisor-result">
                            {/* Advisor Top Bar */}
                            <div className="advisor-top-bar">
                                <div className="top-bar-role">
                                    <div className="role-icon-box">{formData.target_role.charAt(0)}</div>
                                    <div>
                                        <h2>{formData.target_role}</h2>
                                        <p>Personalized AI Strategy</p>
                                    </div>
                                </div>
                                <div className="top-bar-actions">
                                    <button className="action-btn" onClick={handlePrint}><Download size={16} /> Save PDF</button>
                                    <button className="action-btn primary" onClick={() => setGenerated(false)}><RefreshCw size={16} /> Regenerate</button>
                                </div>
                            </div>

                            {/* Score Cards Grid */}
                            <div className="scores-grid">
                                <div className="score-card">
                                    <div className="score-header">
                                        <Brain size={18} className="icon-blue" />
                                        <span>AI Confidence</span>
                                    </div>
                                    <div className="score-value">{roadmapData.confidence_score}%</div>
                                    <div className="score-bar-track">
                                        <div className="score-bar-fill blue" style={{ width: `${roadmapData.confidence_score}%` }}></div>
                                    </div>
                                </div>
                                <div className="score-card">
                                    <div className="score-header">
                                        <Flame size={18} className="icon-orange" />
                                        <span>Market Demand</span>
                                    </div>
                                    <div className="score-value">{roadmapData.market_demand}</div>
                                    <p className="score-desc">Trending in {formData.target_industry}</p>
                                </div>
                                <div className="score-card">
                                    <div className="score-header">
                                        <Trophy size={18} className="icon-purple" />
                                        <span>Estimated Salary</span>
                                    </div>
                                    <div className="score-value">{roadmapData.estimated_salary_range}</div>
                                    <p className="score-desc">Based on market data</p>
                                </div>
                                <div className="score-card">
                                    <div className="score-header">
                                        <BarChart3 size={18} className="icon-green" />
                                        <span>Difficulty</span>
                                    </div>
                                    <div className="score-value">{roadmapData.difficulty}</div>
                                    <p className="score-desc">{formData.timeline} journey</p>
                                </div>
                            </div>

                            {/* Main Result Area with Tabs */}
                            <div className="advisor-main">
                                <div className="advisor-tabs">
                                    <button 
                                        className={`advisor-tab ${activeTab === "roadmap" ? "active" : ""}`}
                                        onClick={() => setActiveTab("roadmap")}
                                    ><Map size={16} /> Learning Roadmap</button>
                                    <button 
                                        className={`advisor-tab ${activeTab === "gap" ? "active" : ""}`}
                                        onClick={() => setActiveTab("gap")}
                                    ><BarChart3 size={16} /> Skill Gap Analysis</button>
                                    <button 
                                        className={`advisor-tab ${activeTab === "plan" ? "active" : ""}`}
                                        onClick={() => setActiveTab("plan")}
                                    ><ClipboardList size={16} /> Weekly Plan</button>
                                    <button 
                                        className={`advisor-tab ${activeTab === "projects" ? "active" : ""}`}
                                        onClick={() => setActiveTab("projects")}
                                    ><Laptop size={16} /> Projects</button>
                                </div>

                                <div className="tab-content">
                                    {/* --- Learning Roadmap Tab --- */}
                                    {activeTab === "roadmap" && (
                                        <div className="timeline-view">
                                            {roadmapData.roadmap.phases.map((phase, pIdx) => (
                                                <div className="phase-card-modern" key={pIdx}>
                                                    <div className="phase-header-modern" onClick={() => setExpandedPhase(expandedPhase === pIdx ? null : pIdx)}>
                                                        <div className="phase-info">
                                                            <div className="phase-icon-circle" style={{ backgroundColor: phase.color + "20", color: phase.color }}>
                                                                {phase.icon || <Map size={20} />}
                                                            </div>
                                                            <div>
                                                                <h4>{phase.title}</h4>
                                                                <span>{phase.duration}</span>
                                                            </div>
                                                        </div>
                                                        {expandedPhase === pIdx ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                    </div>
                                                    {expandedPhase === pIdx && (
                                                        <div className="phase-tasks-modern">
                                                            {phase.tasks.map((task, tIdx) => (
                                                                <div className="task-row" key={tIdx}>
                                                                    <div className="task-check-dot"></div>
                                                                    <div className="task-content">
                                                                        <div className="task-main">
                                                                            <h5>{task.title}</h5>
                                                                            <span className={`diff-badge ${task.difficulty.toLowerCase()}`}>{task.difficulty}</span>
                                                                        </div>
                                                                        <div className="task-sub">
                                                                            <span>{task.duration}</span>
                                                                            <a href={task.resource_url} target="_blank" rel="noreferrer" className="task-link">
                                                                                <ExternalLink size={12} /> {task.resource}
                                                                            </a>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* --- Skill Gap Tab --- */}
                                    {activeTab === "gap" && (
                                        <div className="gap-analysis-view">
                                            <div className="gap-grid-modern">
                                                <div className="gap-chart-container">
                                                    <h4>Skill Mastery</h4>
                                                    <div style={{ width: '100%', height: 260 }}>
                                                        <ResponsiveContainer>
                                                            <PieChart>
                                                                <Pie
                                                                    data={chartData}
                                                                    innerRadius={60}
                                                                    outerRadius={80}
                                                                    paddingAngle={5}
                                                                    dataKey="value"
                                                                >
                                                                    {chartData.map((entry, index) => (
                                                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                                                    ))}
                                                                </Pie>
                                                                <Tooltip />
                                                                <Legend verticalAlign="bottom" height={36}/>
                                                            </PieChart>
                                                        </ResponsiveContainer>
                                                    </div>
                                                    <div className="gap-stats">
                                                        <div className="stat">
                                                            <span className="stat-label">Known</span>
                                                            <span className="stat-val green">{roadmapData.skill_gap.known_percentage}%</span>
                                                        </div>
                                                        <div className="stat">
                                                            <span className="stat-label">Missing</span>
                                                            <span className="stat-val red">{roadmapData.skill_gap.missing_percentage}%</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="gap-lists">
                                                    <div className="gap-list-card">
                                                        <h5><CheckCircle2 size={16} className="text-green" /> What you know</h5>
                                                        <div className="skill-tags">
                                                            {roadmapData.skill_gap.known_skills.map(s => <span className="skill-tag known" key={s}>{s}</span>)}
                                                        </div>
                                                    </div>
                                                    <div className="gap-list-card">
                                                        <h5><AlertCircle size={16} className="text-red" /> What to learn</h5>
                                                        <div className="skill-tags">
                                                            {roadmapData.skill_gap.missing_skills.map(s => <span className="skill-tag missing" key={s}>{s}</span>)}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* --- Weekly Plan Tab --- */}
                                    {activeTab === "plan" && (
                                        <div className="weekly-plan-view">
                                            <div className="plan-header-info">
                                                <Calendar size={20} />
                                                <span>Custom {roadmapData.roadmap.duration} learning schedule based on {formData.weekly_hours}h/week</span>
                                            </div>
                                            <div className="weeks-grid">
                                                {roadmapData.weekly_plan.map(week => (
                                                    <div className="week-card-modern" key={week.week}>
                                                        <div className="week-num">Week {week.week}</div>
                                                        <h5 className="week-focus">{week.focus}</h5>
                                                        <div className="week-hrs">{week.hours} Hours</div>
                                                        <ul className="week-tasks">
                                                            {week.tasks.map((t, i) => <li key={i}>{t}</li>)}
                                                        </ul>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* --- Projects Tab --- */}
                                    {activeTab === "projects" && (
                                        <div className="projects-view">
                                            <div className="projects-grid-modern">
                                                {roadmapData.projects.map((project, idx) => (
                                                    <div className="project-card-modern" key={idx}>
                                                        <div className="project-header">
                                                            <div className="project-badge">{project.difficulty}</div>
                                                            <span className="project-dur">{project.duration}</span>
                                                        </div>
                                                        <h4 className="project-title">{project.title}</h4>
                                                        <p className="project-desc">{project.description}</p>
                                                        <div className="project-stack">
                                                            {project.tech_stack.map(s => <span key={s} className="stack-tag">{s}</span>)}
                                                        </div>
                                                        <button className="project-guide-btn">View Implementation Guide <ArrowRight size={14}/></button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Resource Sidebar / Bottom Section */}
                            <div className="resources-section">
                                <h3 className="section-title-modern"><BookOpen size={20} /> Recommended Learning Resources</h3>
                                <div className="resources-grid-modern">
                                    {roadmapData.recommended_resources.map((res, i) => (
                                        <a href={res.url} target="_blank" rel="noreferrer" className="resource-item-modern" key={i}>
                                            <div className="res-icon">
                                                {res.type === "Course" ? "🎓" : res.type === "Book" ? "📚" : "🔗"}
                                            </div>
                                            <div className="res-info">
                                                <h6>{res.name}</h6>
                                                <span>{res.type} · {res.free ? "Free" : "Premium"}</span>
                                            </div>
                                            <ExternalLink size={14} className="res-arrow" />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            <Footer />
        </>
    );
}
