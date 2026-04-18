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
    // Phase 2 — new fields
    interviewMode    = 'domain',
    experienceLevel  = 'mid',
    interviewRound   = 'technical',
    companyTarget    = 'FAANG',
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
 * Smart submit — handles BOTH async (202 + polling) and sync (200) modes.
 *
 * When Redis/Celery is running the backend returns 202 with {task_id, async:true}.
 * This polls /task-status/<task_id> every `intervalMs` ms until done, calling
 * onProgress(stage, pct) at each tick so the UI shows live processing stages.
 *
 * When Redis is NOT running the backend returns 200 with the full result
 * and this function returns it immediately — zero behaviour change for user.
 *
 * @param {number}   sessionId
 * @param {number}   questionId
 * @param {Blob}     audioBlob
 * @param {string}   transcript       - browser fallback text
 * @param {function} onProgress       - (stage:string, pct:number) => void
 * @param {number}   intervalMs       - poll interval (default 1500ms)
 * @param {number}   timeoutMs        - hard timeout (default 90s)
 * @returns {object} - full answer payload identical to old sync route
 */
export const submitAnswerAsync = async (
    sessionId,
    questionId,
    audioBlob  = null,
    transcript = '',
    onProgress = null,
    intervalMs = 1500,
    timeoutMs  = 90_000,
) => {
    const submitted = await submitAnswer(sessionId, questionId, audioBlob, transcript);

    // Sync mode — backend returned full result immediately
    if (!submitted.async || !submitted.task_id) {
        return submitted;
    }

    // Async mode — poll until task completes
    const { task_id } = submitted;
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, intervalMs));

        const status = await pollTaskStatus(task_id);

        if (onProgress && status.stage) {
            onProgress(status.stage, status.progress ?? 0);
        }

        if (status.ready) {
            if (status.successful) {
                return await getTaskResult(task_id);
            }
            throw new Error(`Task ${task_id} failed during processing.`);
        }
    }

    throw new Error('Answer processing timed out (90s). Please try again.');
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
