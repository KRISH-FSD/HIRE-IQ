// services/interviewApi.js — API service for Mock Interview module
// Handles all communication with the /api/mock backend endpoints

import axios from 'axios';

const API_BASE = 'http://localhost:5000/api/mock';

// Get JWT token from localStorage
const getAuthHeaders = () => {
    const token = localStorage.getItem('hireiq_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const api = axios.create({
    baseURL: API_BASE,
    headers: { 'Content-Type': 'application/json' },
});

// Attach auth token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('hireiq_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

/**
 * Start a new interview session.
 * @returns {Promise<{session_id, job_role, difficulty, feedback_style, questions}>}
 */
export const startSession = async (role, difficulty, numQuestions = 5, feedbackStyle = 'FAANG') => {
    const res = await api.post('/start', {
        role,
        difficulty,
        num_questions: numQuestions,
        feedback_style: feedbackStyle,
    });
    return res.data;
};

/**
 * Submit an answer for a question. Can include audio blob or transcript text.
 * @returns {Promise<{question_id, voice, facial, answer}>}
 */
export const submitAnswer = async (sessionId, questionId, audioBlob = null, transcript = '') => {
    if (audioBlob) {
        const formData = new FormData();
        formData.append('session_id', sessionId);
        formData.append('question_id', questionId);
        formData.append('audio', audioBlob, 'answer.webm');
        formData.append('transcript', transcript);

        const res = await api.post('/submit-answer', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return res.data;
    }

    const res = await api.post('/submit-answer', {
        session_id: sessionId,
        question_id: questionId,
        transcript,
    });
    return res.data;
};

/**
 * End the interview session and get aggregated scores.
 * @returns {Promise<{session_id, total_score, status, summary, roadmap}>}
 */
export const endSession = async (sessionId) => {
    const res = await api.post('/end-session', { session_id: sessionId });
    return res.data;
};

/**
 * Get full session report.
 * @returns {Promise<{session, questions}>}
 */
export const getReport = async (sessionId) => {
    const res = await api.get(`/report/${sessionId}`);
    return res.data;
};

/**
 * Get all past interview sessions.
 * @returns {Promise<{sessions}>}
 */
export const getHistory = async () => {
    const res = await api.get('/history');
    return res.data;
};

/**
 * Download PDF report (placeholder in Phase 1).
 */
export const downloadPdf = async (sessionId) => {
    const res = await api.get(`/report/${sessionId}/pdf`, {
        responseType: 'blob',
    });
    return res.data;
};

/**
 * Analyze a webcam frame (HTTP fallback, Socket.IO preferred).
 */
export const analyzeFace = async (frameBase64) => {
    const res = await api.post('/analyze-face', { frame: frameBase64 });
    return res.data;
};

export default api;
