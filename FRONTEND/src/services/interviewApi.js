// services/interviewApi.js — API service for Mock Interview module
// Handles all communication with the /api/mock backend endpoints
import api from './api';

/**
 * Start a new interview session.
 */
export const startSession = async (role, difficulty, numQuestions = 5, feedbackStyle = 'FAANG', resumeFile = null, jobDescription = '') => {
    let res;
    if (resumeFile || jobDescription) {
        const formData = new FormData();
        formData.append('role', role);
        formData.append('difficulty', difficulty);
        formData.append('num_questions', numQuestions);
        formData.append('feedback_style', feedbackStyle);
        if (resumeFile) formData.append('resume', resumeFile);
        if (jobDescription) formData.append('job_description', jobDescription);
        res = await api.post('/api/mock/start', formData);
    } else {
        res = await api.post('/api/mock/start', {
            role,
            difficulty,
            num_questions: numQuestions,
            feedback_style: feedbackStyle,
        });
    }
    return res.data;
};

/**
 * Submit an answer for a question.
 */
export const submitAnswer = async (sessionId, questionId, audioBlob = null, transcript = '') => {
    if (audioBlob) {
        const formData = new FormData();
        formData.append('session_id', sessionId);
        formData.append('question_id', questionId);
        formData.append('audio', audioBlob, 'answer.webm');
        formData.append('transcript', transcript);

        const res = await api.post('/api/mock/submit-answer', formData);
        return res.data;
    }

    const res = await api.post('/api/mock/submit-answer', {
        session_id: sessionId,
        question_id: questionId,
        transcript,
    });
    return res.data;
};

/**
 * End the interview session.
 */
export const endSession = async (sessionId) => {
    const res = await api.post('/api/mock/end-session', { session_id: sessionId });
    return res.data;
};

/**
 * Get full session report.
 */
export const getReport = async (sessionId) => {
    const res = await api.get(`/api/mock/report/${sessionId}`);
    return res.data;
};

/**
 * Get all past interview sessions.
 */
export const getHistory = async () => {
    const res = await api.get('/api/mock/history');
    return res.data;
};

/**
 * Get dynamic ideal answer (hint) for a question.
 */
export const getHint = async (sessionId, questionText, role, difficulty) => {
    const res = await api.get(`/api/mock/report/${sessionId}/hint`, {
        params: {
            question_text: questionText,
            role,
            difficulty,
        },
    });
    return res.data;
};

/**
 * Download PDF report.
 */
export const downloadPdf = async (sessionId) => {
    const res = await api.get(`/api/mock/report/${sessionId}/pdf`, {
        responseType: 'blob',
    });
    return res.data;
};

/**
 * Analyze a webcam frame.
 */
export const analyzeFace = async (frameBase64) => {
    const res = await api.post('/api/mock/analyze-face', { frame: frameBase64 });
    return res.data;
};

export default api;
