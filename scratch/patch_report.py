import os

filepath = 'e:/MINI PROJECT/HIREIQ/FRONTEND/src/pages/MockInterview/InterviewReport.jsx'

with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update imports
content = content.replace(
    'import { getReport, getHint, downloadPdf } from "../../services/interviewApi";',
    'import { getReport, getHint, downloadPdf, pollSessionStatus } from "../../services/interviewApi";'
)

# 2. Update state definitions inside InterviewReport = () => {
old_state = '''    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");'''

new_state = '''    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pollStatus, setPollStatus] = useState({ state: "processing", progress: 0 });'''

content = content.replace(old_state, new_state)

# 3. Update useEffect
old_use_effect = '''    useEffect(() => {
        (async () => {
            try {
                const data = await getReport(id);
                setReport(data);
            } catch {
                setError("Failed to load report. Please try again.");
            }
            setLoading(false);
        })();
    }, [id]);'''

new_use_effect = '''    useEffect(() => {
        let isMounted = true;
        let timer;
        const fetchReport = async () => {
            if (!isMounted) return;
            try {
                const status = await pollSessionStatus(id);
                if (status.status !== "completed") {
                    setPollStatus({ state: "processing", progress: status.progress });
                    timer = setTimeout(fetchReport, 2000);
                    return;
                }
                
                setPollStatus({ state: "completed", progress: 100 });
                const data = await getReport(id);
                if (isMounted) setReport(data);
            } catch (err) {
                if (isMounted) setError("Failed to load report. Please try again.");
            }
            if (isMounted) setLoading(false);
        };
        fetchReport();
        return () => {
            isMounted = false;
            clearTimeout(timer);
        };
    }, [id]);'''

content = content.replace(old_use_effect, new_use_effect)

# 4. Update the loading screen return
old_loading_ui = '''    /* ══ LOADING ══ */
    if (loading) return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <div className="rp-spinner" />
                    <h2>Loading Report…</h2>
                    <p>Analyzing your performance</p>
                </div>
            </div>
        </>
    );'''

new_loading_ui = '''    /* ══ LOADING ══ */
    if (loading || pollStatus.state === "processing") return (
        <>
            <Navbar />
            <div className={`rp-page ${isLightMode ? "light-mode" : ""}`}>
                {isLightMode ? <Scene3D /> : <BackgroundDecorations />}
                <div className="rp-loading">
                    <div className="rp-spinner" style={pollStatus.state === "processing" ? {borderLeftColor: "#a78bfa"} : {}} />
                    <h2>{pollStatus.state === "processing" ? "Generating Final Report..." : "Loading Report…"}</h2>
                    <p>{pollStatus.state === "processing" 
                         ? "Background AI model is running deep semantic analysis of your answers." 
                         : "Analyzing your performance"}
                    </p>
                    {pollStatus.state === "processing" && (
                        <div style={{ marginTop: '20px', width: '300px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${pollStatus.progress}%`, height: '6px', background: '#8b5cf6', transition: 'width 0.5s ease' }} />
                        </div>
                    )}
                </div>
            </div>
        </>
    );'''

content = content.replace(old_loading_ui, new_loading_ui)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
