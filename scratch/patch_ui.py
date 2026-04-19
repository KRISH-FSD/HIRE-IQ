import os

filepath = 'e:/MINI PROJECT/HIREIQ/FRONTEND/src/pages/MockInterview/InterviewRoom.jsx'

with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Imports
content = content.replace(
    'import { startSession, submitAnswerAsync, endSession } from "../../services/interviewApi";',
    'import { startSession, submitAnswerFastPass, endSession } from "../../services/interviewApi";'
)

# 2. submitAudio function (we replace the whole function block)
old_submit_audio = '''    const submitAudio = async (audioBlob) => {
        setSubmitting(true);
        try {
            const q = questions[currentIdx];
            const result = await submitAnswerAsync(
                sessionId,
                q.id,
                audioBlob,
                "",
                (stage, progress) => {
                    if (stage) {
                        setAnalysisMessage(stage);
                    }
                    if (typeof progress === "number" && progress >= 85) {
                        setAnalysisType("finalizing");
                    }
                }
            );
            setCurrentFeedback(result);
            
            // If the backend generated a dynamic next question, add it to our list
            if (result.next_question) {
                setQuestions(prev => {
                    const exists = prev.some(existing => existing.id === result.next_question.id);
                    if (exists) return prev;
                    return [...prev, result.next_question];
                });
            }
            
            setAnswerSubmitted(true);
            
            // Speak the AI feedback automatically
            if (result.answer?.ai_feedback) {
                speakText(result.answer.ai_feedback);
            }
        } catch (err) {
            console.error("Submit Error:", err);
            setError("Failed to analyze your audio answer.");
        }
        setSubmitting(false);
    };'''

new_submit_audio = '''    const submitAudio = async (audioBlob) => {
        setSubmitting(true);
        setAnalysisMessage("Running Fast Pass Analysis...");
        try {
            const q = questions[currentIdx];
            const result = await submitAnswerFastPass(sessionId, q.id, audioBlob, "");
            setCurrentFeedback(result);
            
            if (result.next_question) {
                setQuestions(prev => {
                    const exists = prev.some(existing => existing.id === result.next_question.id);
                    if (exists) return prev;
                    return [...prev, result.next_question];
                });
            }
            
            setAnswerSubmitted(true);
        } catch (err) {
            console.error("Submit Error:", err);
            setError("Failed to analyze your audio answer.");
        }
        setSubmitting(false);
    };'''

content = content.replace(old_submit_audio, new_submit_audio)

# 3. The feedback card. We replace from `<div className="feedback-header">` down to `</div>` corresponding to the deep metrics container.
# This requires a regex or explicit string slicing. Let's do explicit replacement from '                                    <div className="feedback-header">'
# down to the end of the metrics list.
old_feedback_card_chunk1 = '''                                    <div className="feedback-header">
                                        <h4 className="feedback-title"><BarChart3 size={20} /> Analysis Summary</h4>
                                        <div className="overall-badge">
                                            <span className="badge-text">MATCH SCORE</span>
                                            <motion.span 
                                                className="badge-score" 
                                                initial={{ scale: 0, rotate: -20 }} 
                                                animate={{ scale: 1, rotate: 0 }} 
                                                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.3 }}
                                            >
                                                {currentFeedback.answer?.overall_answer_score}
                                            </motion.span>
                                        </div>
                                    </div>'''

new_feedback_card_chunk1 = '''                                    <div className="feedback-header">
                                        <h4 className="feedback-title"><Zap size={20} /> Fast Analysis Complete</h4>
                                        <div className="overall-badge">
                                            <span className="badge-text">QUALITY SCORE</span>
                                            <motion.span 
                                                className="badge-score" 
                                                initial={{ scale: 0, rotate: -20 }} 
                                                animate={{ scale: 1, rotate: 0 }} 
                                                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.3 }}
                                            >
                                                {currentFeedback.fast_analysis?.fast_score || 0}
                                            </motion.span>
                                        </div>
                                    </div>'''
content = content.replace(old_feedback_card_chunk1, new_feedback_card_chunk1)

# Now we remove the deep AI feedback UI
import re

old_deep_feedback_block = re.search(r'\{/\* AI Answer Quality \*/\}.*?\{/\* Deep Metrics Multi-column \*/\}', content, re.DOTALL)
if old_deep_feedback_block:
    new_deep_feedback_block = '''{/* Deep Metrics Multi-column */}'''
    content = content.replace(old_deep_feedback_block.group(0), new_deep_feedback_block)

# Now rewrite the metrics column bindings to use fast_analysis
content = content.replace('currentFeedback.voice.pace_wpm', '(currentFeedback.fast_analysis?.pace_wpm || 0)')
content = content.replace('currentFeedback.voice.pitch_avg?.toFixed(1)', '(currentFeedback.fast_analysis?.pitch_avg || 0)?.toFixed(1)')
content = content.replace('currentFeedback.voice.filler_word_count', '(currentFeedback.fast_analysis?.fillers || 0)')
content = content.replace('currentFeedback.voice.clarity_score', '(currentFeedback.fast_analysis?.energy_score || 0)')
content = content.replace('currentFeedback.facial.dominant_emotion', '(currentFeedback.fast_analysis?.dominant_emotion || "neutral")')

# Remove rendering condition `currentFeedback.voice ? (` and replace with just boolean true
content = content.replace('currentFeedback.voice ? (', 'true ? (')
content = content.replace('currentFeedback.facial ? (', 'true ? (')

# Let's add a note to the hint block.
old_ai_feedback_box_pattern = r'\{/\* Deep Metrics Multi-column \*/\}'
new_ai_feedback_box = '''
                                    <div className="ai-feedback-box" style={{marginBottom: "20px"}}>
                                        <p className="ai-feedback-text">Your answer has been processed instantly. Our AI background workers are currently generating deep semantic feedback, actionable tips, and ideal hint answers. These will be available in your final report.</p>
                                    </div>
                                    {/* Deep Metrics Multi-column */}'''
content = content.replace(old_ai_feedback_box_pattern, new_ai_feedback_box)


with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
