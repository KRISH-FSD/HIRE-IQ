// services/interviewApi.js — API service for Mock Interview module
// Handles all communication with the /api/mock backend endpoints
import api from './api';

/**
 * Start a new interview session.
 * Phase 2: Added interviewMode, experienceLevel, interviewRound, companyTarget.
 */
export const startSession = async (
    role,
    difficulty,
    numQuestions     = 5,
    feedbackStyle    = 'FAANG',
    resumeFile       = null,
    jobDescription   = '',
    // Phase 2 — interview type fields
    interviewMode    = 'domain',
    experienceLevel  = 'mid',
    interviewRound   = 'technical',
    companyTarget    = 'FAANG',
    // Phase 4 — dual-mode system
    sessionMode      = 'practice',   // 'practice' | 'interview'
) => {
    const commonFields = {
        role,
        difficulty,
        num_questions:    numQuestions,
        feedback_style:   feedbackStyle,
        interview_mode:   interviewMode,
        experience_level: experienceLevel,
        interview_round:  interviewRound,
        company_target:   companyTarget,
        session_mode:     sessionMode,
    };

    let res;
    if (resumeFile || jobDescription) {
        const formData = new FormData();
        Object.entries(commonFields).forEach(([k, v]) => formData.append(k, v));
        if (resumeFile)     formData.append('resume', resumeFile);
        if (jobDescription) formData.append('job_description', jobDescription);
        res = await api.post('/api/mock/start', formData);
    } else {
        res = await api.post('/api/mock/start', commonFields);
    }
    return res.data;
};


/**
 * Submit an answer for a question (raw HTTP — sync response).
 * For async behaviour with progress use submitAnswerAsync() below.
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
        session_id:  sessionId,
        question_id: questionId,
        transcript,
    });
    return res.data;
};

/* ─────────────────────────────────────────────────────────────
   PHASE 3 — Async Task Helpers
───────────────────────────────────────────────────────────── */

/**
 * Poll the Celery task state once.
 * Returns: {task_id, status, stage, progress, ready, successful}
 */
export const pollTaskStatus = async (taskId) => {
    const res = await api.get(`/api/mock/task-status/${taskId}`);
    return res.data;
};

/**
 * Retrieve the result of a completed Celery task.
 * Only call after pollTaskStatus returns ready === true && successful === true.
 */
export const getTaskResult = async (taskId) => {
    const res = await api.get(`/api/mock/task-result/${taskId}`);
    return res.data;
};

/**
 * The backend now processes the answer in two pieces: 
 * 1. Fast Pass (2-3 seconds): Transcribes, gets voice stats, scores and returns the Next Question immediately.
 * 2. Deep Pass (Background Celery): Extracts tips, feedback, and ideal answers.
 * 
 * Therefore, we just call the standard submitAnswer and the user can proceed!
 */
export const submitAnswerFastPass = async (sessionId, questionId, audioBlob = null, transcript = '') => {
    return await submitAnswer(sessionId, questionId, audioBlob, transcript);
};

/**
 * Poll the overall interview status. 
 * Used on the final "Processing Report" screen to wait for the background deep pass.
 */
export const pollSessionStatus = async (sessionId) => {
    const res = await api.get(`/api/mock/session-status/${sessionId}`);
    return res.data;
};

/* ─────────────────────────────────────────────────────────────
   Standard helpers (unchanged)
───────────────────────────────────────────────────────────── */

/** End the interview session and compute 5-pillar scores. */
export const endSession = async (sessionId) => {
    const res = await api.post('/api/mock/end-session', { session_id: sessionId });
    return res.data;
};

/** Get full session report (includes pillars, letter_grade). */
export const getReport = async (sessionId) => {
    const res = await api.get(`/api/mock/report/${sessionId}`);
    return res.data;
};

/** Get all past interview sessions. */
export const getHistory = async () => {
    const res = await api.get('/api/mock/history');
    return res.data;
};

/** Get dynamic ideal answer (hint) for a question. */
export const getHint = async (sessionId, questionText, role, difficulty) => {
    const res = await api.get(`/api/mock/report/${sessionId}/hint`, {
        params: { question_text: questionText, role, difficulty },
    });
    return res.data;
};

/** Download PDF report. */
export const downloadPdf = async (sessionId) => {
    const res = await api.get(`/api/mock/report/${sessionId}/pdf`, { responseType: 'blob' });
    return res.data;
};

/** Analyze a webcam frame (SocketIO path preferred — this is the REST fallback). */
export const analyzeFace = async (frameBase64) => {
    const res = await api.post('/api/mock/analyze-face', { frame: frameBase64 });
    return res.data;
};

export default api;
