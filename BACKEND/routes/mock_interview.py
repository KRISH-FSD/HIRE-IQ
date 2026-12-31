# routes/mock_interview.py — Mock Interview API
# All routes are prefixed with /api/mock (registered in app.py)

from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db, socketio
from models import MockInterview, InterviewQuestion, FacialAnalysis, VoiceAnalysis, AnswerAnalysis
from datetime import datetime
import random
import os
import json
from io import BytesIO
from services.voice_processor import voice_processor
from services.whisper_service import whisper_service
from services.gemini_service import gemini_service
from services.domain_interview_service import (
    get_domain_question_entries,
    get_domain_questions,
    evaluate_domain_answer,
)
from services.audio_converter import convert_to_wav
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Spacer,
    Paragraph,
    Table,
    TableStyle,
    KeepTogether,
)

mock_bp = Blueprint("mock", __name__)


def log_step(step_name):
    """Utility for timestamped logging."""
    print(f"[{datetime.utcnow().strftime('%H:%M:%S')}] 🕒 {step_name}")


def _pdf_safe(text):
    if text is None:
        return "—"
    text = str(text).strip()
    return text or "—"


def _build_session_report_payload(session_id: int, user_id: int):
    session = MockInterview.query.filter_by(id=session_id, user_id=int(user_id)).first()
    if not session:
        return None

    questions = InterviewQuestion.query.filter_by(session_id=session_id).order_by(InterviewQuestion.order_num).all()
    answer_map = {a.question_id: a for a in AnswerAnalysis.query.filter_by(session_id=session_id).all()}
    voice_map = {v.question_id: v for v in VoiceAnalysis.query.filter_by(session_id=session_id).all()}
    facial_map = {f.question_id: f for f in FacialAnalysis.query.filter_by(session_id=session_id).all()}

    per_question = []
    for q in questions:
        q_data = {
            "question_id": q.id,
            "question_text": q.question_text,
            "order": q.order_num,
            "difficulty": q.difficulty,
            "time_limit": q.time_limit_secs,
        }

        aa = answer_map.get(q.id)
        if aa:
            q_data["answer"] = {
                "relevance_score": aa.relevance_score,
                "depth_score": aa.depth_score,
                "communication_score": aa.communication_score,
                "overall_score": aa.overall_answer_score,
                "ai_feedback": aa.ai_feedback,
                "improvement_tips": aa.improvement_tips,
                "ideal_answer_hint": aa.ideal_answer_hint,
            }

        va = voice_map.get(q.id)
        if va:
            q_data["voice"] = {
                "transcript": va.transcript_text,
                "pace_wpm": va.pace_wpm,
                "pitch_avg": va.pitch_avg,
                "energy_score": va.energy_score,
                "filler_word_count": va.filler_word_count,
                "filler_words_detail": va.filler_words_detail,
                "clarity_score": va.clarity_score,
            }

        fa = facial_map.get(q.id)
        if fa:
            q_data["facial"] = {
                "dominant_emotion": fa.dominant_emotion,
                "confidence_score": fa.confidence_score,
                "eye_contact_score": fa.eye_contact_score,
                "posture_score": fa.posture_score,
                "emotion_timeline": fa.emotion_timeline,
            }

        per_question.append(q_data)

    return {
        "session_model": session,
        "session": {
            "id": session.id,
            "job_role": session.job_role,
            "difficulty": session.difficulty,
            "total_score": session.total_score,
            "letter_grade": (session.improvement_roadmap or {}).get("letter_grade", "N/A"),
            "status": session.status,
            "feedback_style": session.feedback_style,
            "num_questions": session.num_questions,
            "created_at": session.created_at.isoformat() if session.created_at else None,
            "improvement_roadmap": session.improvement_roadmap,
            "pillars": (session.improvement_roadmap or {}).get("pillars", {}),
            "score_breakdown": (session.improvement_roadmap or {}).get("score_breakdown", {}),
        },
        "questions": per_question,
    }


def _generate_report_pdf(report_data: dict) -> BytesIO:
    session = report_data["session"]
    roadmap = session.get("improvement_roadmap") or {}
    pillars = session.get("pillars") or {}
    questions = report_data.get("questions") or []

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=34,
        leftMargin=34,
        topMargin=36,
        bottomMargin=32,
        title=f"HireIQ Interview Report #{session['id']}",
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="PdfTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=24,
        leading=28,
        textColor=colors.HexColor("#111827"),
        spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        name="PdfSubtitle",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=14,
    ))
    styles.add(ParagraphStyle(
        name="PdfSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=13,
        leading=16,
        textColor=colors.HexColor("#6D28D9"),
        spaceBefore=8,
        spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="PdfBody",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#334155"),
    ))
    styles.add(ParagraphStyle(
        name="PdfSmall",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#64748B"),
    ))
    styles.add(ParagraphStyle(
        name="PdfCenteredMetric",
        parent=styles["BodyText"],
        fontName="Helvetica-Bold",
        fontSize=16,
        leading=18,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#6D28D9"),
    ))

    story = []

    created_at = session.get("created_at")
    created_label = "—"
    if created_at:
        try:
            created_label = datetime.fromisoformat(created_at).strftime("%d %b %Y")
        except ValueError:
            created_label = created_at

    story.append(Paragraph("HireIQ Interview Report", styles["PdfTitle"]))
    story.append(Paragraph(
        f"{_pdf_safe(session.get('job_role'))} · {_pdf_safe(session.get('difficulty'))} difficulty · {created_label}",
        styles["PdfSubtitle"],
    ))

    summary_rows = [[
        Paragraph(f"<b>{round(session.get('total_score') or 0)}%</b><br/><font size='8' color='#64748B'>Overall Score</font>", styles["PdfCenteredMetric"]),
        Paragraph(f"<b>{_pdf_safe(session.get('letter_grade'))}</b><br/><font size='8' color='#64748B'>Letter Grade</font>", styles["PdfCenteredMetric"]),
        Paragraph(f"<b>{len(questions)}</b><br/><font size='8' color='#64748B'>Questions</font>", styles["PdfCenteredMetric"]),
        Paragraph(f"<b>{_pdf_safe(roadmap.get('overall_verdict', 'Pending'))}</b><br/><font size='8' color='#64748B'>Verdict</font>", styles["PdfCenteredMetric"]),
    ]]
    summary_table = Table(summary_rows, colWidths=[1.55 * inch] * 4)
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.white),
        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 14),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Session Overview", styles["PdfSection"]))
    overview_table = Table([
        ["Role", _pdf_safe(session.get("job_role")), "Difficulty", _pdf_safe(session.get("difficulty"))],
        ["Status", _pdf_safe(session.get("status")).replace("_", " ").title(), "Feedback Style", _pdf_safe(session.get("feedback_style"))],
        ["Questions", str(session.get("num_questions") or len(questions)), "Report Date", created_label],
    ], colWidths=[1.2 * inch, 2.0 * inch, 1.3 * inch, 2.0 * inch])
    overview_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
        ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(overview_table)
    story.append(Spacer(1, 14))

    if pillars:
        story.append(Paragraph("5-Pillar Performance", styles["PdfSection"]))
        pillar_rows = [["Pillar", "Score"]]
        for label, key in [
            ("Content Quality", "content_quality"),
            ("Communication", "communication"),
            ("Presence", "presence"),
            ("Consistency", "consistency"),
            ("Improvement Trend", "improvement_trend"),
        ]:
            pillar_rows.append([label, f"{round(pillars.get(key) or 0)}%"])
        pillar_table = Table(pillar_rows, colWidths=[4.6 * inch, 1.5 * inch])
        pillar_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EEF2FF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#4C1D95")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("BACKGROUND", (0, 1), (-1, -1), colors.white),
            ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#DDD6FE")),
            ("INNERGRID", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
            ("ALIGN", (1, 1), (1, -1), "CENTER"),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ]))
        story.append(pillar_table)
        story.append(Spacer(1, 14))

    strengths = roadmap.get("strengths") or []
    improvements = roadmap.get("areas_to_improve") or []
    actions = roadmap.get("action_items") or []
    if strengths or improvements or actions:
        story.append(Paragraph("Improvement Roadmap", styles["PdfSection"]))
        for heading, items in [
            ("Strengths", strengths),
            ("Areas To Improve", improvements),
            ("Action Items", actions),
        ]:
            if not items:
                continue
            story.append(Paragraph(f"<b>{heading}</b>", styles["PdfBody"]))
            for item in items[:5]:
                story.append(Paragraph(f"• {_pdf_safe(item)}", styles["PdfBody"]))
            story.append(Spacer(1, 8))

    story.append(Paragraph("Question Breakdown", styles["PdfSection"]))
    for idx, q in enumerate(questions, start=1):
        answer = q.get("answer") or {}
        voice = q.get("voice") or {}
        facial = q.get("facial") or {}
        tips = answer.get("improvement_tips") or []

        block = [
            Paragraph(f"Q{idx}. {_pdf_safe(q.get('question_text'))}", styles["PdfBody"]),
            Spacer(1, 4),
        ]

        meta_table = Table([
            ["Overall", f"{round(answer.get('overall_score') or 0)}%", "Relevance", f"{round(answer.get('relevance_score') or 0)}%"],
            ["Depth", f"{round(answer.get('depth_score') or 0)}%", "Communication", f"{round(answer.get('communication_score') or 0)}%"],
            ["Pace", f"{round(voice.get('pace_wpm') or 0)} wpm", "Fillers", str(voice.get('filler_word_count') or 0)],
            ["Confidence", f"{round(facial.get('confidence_score') or 0)}%", "Eye Contact", f"{round(facial.get('eye_contact_score') or 0)}%"],
        ], colWidths=[1.1 * inch, 1.25 * inch, 1.2 * inch, 1.7 * inch])
        meta_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
            ("INNERGRID", (0, 0), (-1, -1), 1, colors.HexColor("#E2E8F0")),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        block.append(meta_table)
        block.append(Spacer(1, 6))
        block.append(Paragraph(f"<b>AI Feedback:</b> {_pdf_safe(answer.get('ai_feedback'))}", styles["PdfBody"]))

        transcript = voice.get("transcript")
        if transcript:
            transcript_preview = transcript[:400] + ("..." if len(transcript) > 400 else "")
            block.append(Spacer(1, 4))
            block.append(Paragraph(f"<b>Transcript:</b> {_pdf_safe(transcript_preview)}", styles["PdfSmall"]))

        if tips:
            block.append(Spacer(1, 4))
            block.append(Paragraph("<b>Improvement Tips:</b>", styles["PdfBody"]))
            for tip in tips[:3]:
                block.append(Paragraph(f"• {_pdf_safe(tip)}", styles["PdfSmall"]))

        hint = answer.get("ideal_answer_hint")
        if hint:
            block.append(Spacer(1, 4))
            block.append(Paragraph(f"<b>Ideal Answer Hint:</b> {_pdf_safe(hint)}", styles["PdfSmall"]))

        story.append(KeepTogether(block))
        story.append(Spacer(1, 12))

    def add_page(canvas, doc_obj):
        canvas.saveState()
        canvas.setFillColor(colors.HexColor("#6D28D9"))
        canvas.setFont("Helvetica-Bold", 10)
        canvas.drawString(doc.leftMargin, A4[1] - 24, "HireIQ")
        canvas.setFillColor(colors.HexColor("#94A3B8"))
        canvas.setFont("Helvetica", 8)
        canvas.drawRightString(A4[0] - doc.rightMargin, 20, f"Page {doc_obj.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=add_page, onLaterPages=add_page)
    buffer.seek(0)
    return buffer


# ══════════════════════════════════════════════════════════════════
#  QUESTION BANK
# ══════════════════════════════════════════════════════════════════

def load_question_bank():
    try:
        first_q_bank_id = None
        # BUG-07 FIX: Use 'DATA' (uppercase) to match actual folder name on disk
        bank_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "DATA", "question_bank.json")
        with open(bank_path, "r", encoding="utf-8") as f:
            return json.load(f)
        if not eval_source or not eval_reason:
            derived_eval = _derive_evaluation_meta(ai_feedback, tips)
            eval_source = eval_source or derived_eval["evaluation_source"]
            eval_reason = eval_reason or derived_eval["evaluation_reason"]

    except Exception as e:
        print(f"⚠️ Failed to load external question_bank.json: {e}")
        return {}

QUESTION_BANK = load_question_bank()
# BUG-04 FIX: Warn operator immediately if question bank failed to load
if not QUESTION_BANK:
    print("🚨 [STARTUP] question_bank.json is EMPTY or MISSING. All sessions will use DEFAULT_QUESTIONS fallback!")

DEFAULT_QUESTIONS = {
    "easy": [
        "Tell me about yourself.",
        "Why are you interested in this role?",
        "What are your greatest strengths?",
        "Describe a challenge you overcame at work.",
        "Where do you see yourself in 5 years?",
    ],
    "medium": [
        "Tell me about a time you disagreed with your manager. How did you handle it?",
        "Describe a situation where you had to learn something new quickly.",
        "How do you handle tight deadlines with competing priorities?",
        "Give an example of when you showed leadership.",
        "Describe a failure and what you learned from it.",
    ],
    "hard": [
        "How would you handle a project that's significantly behind schedule?",
        "Describe a time you had to make a decision with incomplete information.",
        "How do you influence without authority?",
        "Tell me about a time you had to deliver bad news to a stakeholder.",
        "Describe your approach to strategic thinking in your role.",
    ],
}


def _transcript_quality_score(text: str) -> float:
    """Heuristic quality score used to prefer cleaner transcripts for evaluation."""
    if not text:
        return 0.0

    cleaned = " ".join(text.split()).strip()
    if not cleaned:
        return 0.0

    words = cleaned.split()
    alpha_chars = sum(ch.isalpha() for ch in cleaned)
    total_chars = max(len(cleaned), 1)
    unique_ratio = len(set(w.lower() for w in words)) / max(len(words), 1)
    alpha_ratio = alpha_chars / total_chars

    score = min(len(words), 40) * 1.5
    score += alpha_ratio * 35
    score += unique_ratio * 20

    if len(words) < 3:
        score -= 40
    if alpha_ratio < 0.55:
        score -= 20

    return round(score, 2)


def choose_best_transcript(whisper_text: str, provided_text: str) -> tuple[str, str]:
    """
    Pick the more trustworthy transcript between Whisper output and browser fallback.
    Returns (transcript, source).
    """
    whisper_text = (whisper_text or "").strip()
    provided_text = (provided_text or "").strip()

    if not whisper_text and not provided_text:
        return "No audio detected.", "none"
    if whisper_text and not provided_text:
        return whisper_text, "whisper"
    if provided_text and not whisper_text:
        return provided_text, "browser"

    whisper_score = _transcript_quality_score(whisper_text)
    provided_score = _transcript_quality_score(provided_text)

    if provided_score >= whisper_score + 8:
        return provided_text, "browser"
    return whisper_text, "whisper"


def has_meaningful_audio_signal(audio_path: str | None, voice_stats: dict | None = None) -> bool:
    """Decide whether we captured real answer audio even if transcript quality is poor."""
    duration = 0.0
    if voice_stats:
        try:
            duration = float(voice_stats.get("duration", 0) or 0)
        except (TypeError, ValueError):
            duration = 0.0

    size_bytes = 0
    if audio_path and os.path.exists(audio_path):
        try:
            size_bytes = os.path.getsize(audio_path)
        except OSError:
            size_bytes = 0

    return duration >= 1.25 or size_bytes >= 8 * 1024


def build_insufficient_answer_analysis(reason: str, duration_secs: float = 0.0) -> dict:
    """Static low-score response for silence / rushed / unusable answers."""
    duration_note = f"Detected answer length: about {duration_secs:.1f}s." if duration_secs > 0 else "No usable answer audio was detected."

    if reason == "silent":
        return {
            "relevance": 5,
            "depth": 0,
            "communication": 5,
            "feedback": (
                "No meaningful spoken answer was detected, so this attempt is being scored as silence. "
                f"{duration_note} The evaluator cannot judge your actual knowledge until you provide a spoken response."
            ),
            "tips": [
                "Start speaking after the recording indicator appears",
                "Keep your microphone close and check browser mic permission",
                "Answer in full sentences instead of leaving the response blank",
            ],
            "hint": "A valid interview answer should clearly address the question in a complete spoken response.",
            "_evaluation_source": "invalid",
            "_evaluation_reason": "No meaningful spoken answer was detected.",
        }

    if reason == "too_short":
        return {
            "relevance": 0,
            "depth": 0,
            "communication": 0,
            "feedback": (
                "Your answer was under 5 seconds, so this attempt is being scored as invalid and returns zero. "
                f"{duration_note} Very short answers usually miss explanation, structure, and supporting detail."
            ),
            "tips": [
                "Speak for at least 5 seconds and explain your reasoning",
                "Include a definition, example, or outcome instead of a one-line reply",
                "Use a simple structure: answer -> explanation -> example",
            ],
            "hint": "A stronger answer should explain the concept, expand with details, and include at least one clear example or breakdown.",
            "_evaluation_source": "invalid",
            "_evaluation_reason": "Answer was too short to evaluate.",
        }

    return {
        "relevance": 15,
        "depth": 10,
        "communication": 20,
        "feedback": (
            "The response quality was too weak for reliable evaluation, so a low static score was assigned instead of a normal AI score. "
            f"{duration_note}"
        ),
        "tips": [
            "Speak clearly and avoid stopping immediately after starting",
            "Give a complete response, not just keywords",
            "Stay on the question and support your answer with at least one detail",
        ],
        "hint": "A complete spoken answer gives the evaluator enough content to judge relevance, depth, and communication.",
        "_evaluation_source": "invalid",
        "_evaluation_reason": "Answer was too weak for reliable evaluation.",
    }


def get_questions_for_session(job_role, difficulty, num_questions):
    """Domain-mode question source: always use the answer-backed dataset."""
    domain_questions = get_domain_questions(job_role, difficulty, num_questions)
    if domain_questions:
        return domain_questions

    print(
        f"[DomainDataset] No domain questions found for role='{job_role}' difficulty='{difficulty}'. "
        "Falling back to a single generic domain question instead of the legacy question bank."
    )
    return [f"Tell me about your experience as a {job_role}."]


def _evaluation_label(source: str | None) -> str:
    labels = {
        "gemini": "Gemini AI",
        "domain_dataset": "Local fallback scoring",
        "invalid": "Invalid/insufficient answer",
        "fallback": "Fallback scoring",
        "none": "No evaluation",
    }
    return labels.get(source or "none", "Fallback scoring")


# ══════════════════════════════════════════════════════════════════
#  ROUTE 1: POST /api/mock/start — Create new interview session
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/start", methods=["POST"])
@jwt_required()
def start_session():
    user_id = get_jwt_identity()

    if request.is_json:
        data = request.json
    else:
        data = request.form

    job_role        = data.get("role", "Software Engineer")
    difficulty      = data.get("difficulty", "Medium")
    num_questions   = int(data.get("num_questions", 5))
    feedback_style  = data.get("feedback_style", "FAANG")
    job_description = data.get("job_description", "")

    # Phase 2 — New fields
    interview_mode   = data.get("interview_mode", "domain")       # domain|resume|hr
    experience_level = data.get("experience_level", "mid")        # fresher|mid|senior
    interview_round  = data.get("interview_round", "technical")   # screening|technical|system_design|final
    company_target   = data.get("company_target", "FAANG")        # FAANG|Startup|Product MNC|...

    resume_file = request.files.get("resume")
    resume_text = ""
    if resume_file:
        from ats_system.resume_parser import extract_resume_text
        resume_raw, _ = extract_resume_text(resume_file)
        if resume_raw:
            resume_text = resume_raw

    try:
        # ── Question generation routing by mode ──
        if interview_mode == "resume":
            log_step("[Mode: resume] Using fixed intro question")
            first_q_text = "Tell me about yourself."

        elif interview_mode == "hr":
            log_step("[Mode: hr] Using fixed intro question")
            first_q_text = "Tell me about yourself."
            first_q_bank_id = None

        else:
            # domain mode — use static bank (save LLM quota!)
            domain_entries = get_domain_question_entries(job_role, difficulty)
            if domain_entries:
                first_entry = random.choice(domain_entries)
                first_q_text = first_entry.get("question") or f"Tell me about your experience as a {job_role}."
                first_q_bank_id = first_entry.get("id")
            else:
                q_list = get_questions_for_session(job_role, difficulty, 1)
                first_q_text = q_list[0] if q_list else f"Tell me about your experience as a {job_role}."
                first_q_bank_id = None
            log_step(f"[Mode: domain] Selected local question: {first_q_text}")
        if interview_mode != "domain":
            first_q_bank_id = None

        session = MockInterview(
            user_id=int(user_id),
            job_role=job_role,
            difficulty=difficulty,
            num_questions=num_questions,
            feedback_style=feedback_style,
            total_score=0,
            questions=[first_q_text],
            answers=[],
            feedback=[],
            status="in_progress",
            resume_text=resume_text,
            job_description=job_description,
            # Store new fields in improvement_roadmap JSON until schema migration
            improvement_roadmap={
                "interview_mode":   interview_mode,
                "experience_level": experience_level,
                "interview_round":  interview_round,
                "company_target":   company_target,
            },
            created_at=datetime.utcnow()
        )
        db.session.add(session)
        db.session.commit()

        q = InterviewQuestion(
            session_id=session.id,
            question_text=first_q_text,
            difficulty=difficulty,
            order_num=1,
            bank_id=first_q_bank_id,
            time_limit_secs=(
                90  if interview_mode == "hr"
                else 120 if difficulty.lower() == "easy"
                else 150 if difficulty.lower() == "medium"
                else 180
            )
        )
        db.session.add(q)
        db.session.commit()

        return jsonify({
            "session_id":      session.id,
            "job_role":        job_role,
            "difficulty":      difficulty,
            "feedback_style":  feedback_style,
            "total_questions": num_questions,
            "interview_mode":  interview_mode,
            "question_source": "domain_question_bank_with_answers"
                if interview_mode == "domain" else interview_mode,
            "experience_level": experience_level,
            "interview_round": interview_round,
            "company_target":  company_target,
            "questions": [
                {
                    "id":         q.id,
                    "text":       q.question_text,
                    "order":      q.order_num,
                    "time_limit": q.time_limit_secs,
                    "bank_id":    q.bank_id,
                    "source": "domain_question_bank_with_answers"
                        if interview_mode == "domain" else interview_mode,
                }
            ]
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to start session: {str(e)}\n"}), 500


# ══════════════════════════════════════════════════════════════════
#  ROUTE 2: POST /api/mock/submit-answer — Submit answer + analysis
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/submit-answer", methods=["POST"])
@jwt_required()
def submit_answer():
    user_id = get_jwt_identity()

    data = request.get_json(silent=True) or {}
    session_id  = request.form.get("session_id")  or data.get("session_id")
    question_id = request.form.get("question_id") or data.get("question_id")

    if not session_id or not question_id:
        return jsonify({"error": "session_id and question_id are required"}), 400

    # Verify ownership
    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404

    question = InterviewQuestion.query.filter_by(id=int(question_id), session_id=int(session_id)).first()
    if not question:
        return jsonify({"error": "Question not found"}), 404

    # Demo mode keeps answer processing synchronous so the project runs
    # with just frontend + backend + database.
    # Save audio file if provided

    audio_file = request.files.get("audio")
    audio_path = None
    wav_path = None
    if audio_file:
        upload_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "uploads", "audio")
        os.makedirs(upload_dir, exist_ok=True)
        # Save original .webm from browser
        timestamp = datetime.utcnow().strftime('%Y%m%d%H%M%S')
        audio_filename = f"session_{session_id}_q{question_id}_{timestamp}.webm"
        audio_path = os.path.join(upload_dir, audio_filename)
        audio_file.save(audio_path)
        saved_size = os.path.getsize(audio_path)
        print(f"[SubmitAnswer] 🎙️ Saved audio: {audio_filename} ({saved_size / 1024:.1f} KB)")

        if saved_size < 1000:
            print(f"[SubmitAnswer] ⚠️  Audio file too small ({saved_size} bytes) — likely empty recording. Skipping.")
            audio_path = None
        else:
            # Try to convert .webm → .wav for Librosa (needs WAV).
            # Whisper can read .webm directly, so we always have something to transcribe.
            converted = convert_to_wav(audio_path)
            if converted and os.path.exists(converted):
                wav_path = converted
                print(f"[SubmitAnswer] ✅ Audio converted to WAV: {os.path.basename(wav_path)}")
            else:
                # ffmpeg unavailable — Whisper can still read the .webm
                wav_path = audio_path  # Point at the .webm; Whisper handles it internally
                print(f"[SubmitAnswer] ⚠️  WAV conversion failed. Whisper will attempt .webm directly.")

    placeholder_transcript = (
        request.form.get("transcript", "")
        or data.get("transcript", "")
    )

    # ── REAL AI INTEGRATION: Whisper STT + Librosa Analysis ──────
    transcript = ""
    voice_stats = None
    filler_stats = {"count": 0, "details": []}
    browser_transcript_word_count = len(placeholder_transcript.split())
    browser_transcript_score = _transcript_quality_score(placeholder_transcript)
    prefer_browser_transcript = (
        browser_transcript_word_count >= 10 and browser_transcript_score >= 55
    )

    audio_for_analysis = wav_path or audio_path  # use WAV if available, else original webm
    if audio_for_analysis and os.path.exists(audio_for_analysis):
        if prefer_browser_transcript:
            transcript = placeholder_transcript
            print(
                f"[SubmitAnswer] Using browser transcript directly "
                f"({browser_transcript_word_count} words, score={browser_transcript_score:.1f})"
            )
        else:
            # 1. Speech-to-Text via Whisper
            try:
                log_step(f"Running Whisper transcription on {os.path.basename(audio_for_analysis)}")
                transcript = whisper_service.transcribe(audio_for_analysis) or ""
                print(f"[SubmitAnswer] 📝 Transcript ({len(transcript.split())} words): {transcript[:120]}...")
            except Exception as e:
                print(f"[SubmitAnswer] ❌ Whisper transcription failed: {str(e)}")
                transcript = ""

        # 2. Prosody Analysis — only works reliably on WAV
        wav_for_librosa = wav_path if (wav_path and wav_path.endswith('.wav')) else None
        if wav_for_librosa and os.path.exists(wav_for_librosa):
            try:
                log_step("Running Librosa audio analysis")
                voice_stats = voice_processor.analyze_audio(wav_for_librosa, transcript)
                if voice_stats:
                    print(f"[SubmitAnswer] ✅ Voice stats: pace={voice_stats.get('pace_wpm')} wpm, pitch={voice_stats.get('avg_pitch')} Hz")
                else:
                    print(f"[SubmitAnswer] ⚠️  Librosa analysis returned None (silent audio?)")
            except Exception as e:
                print(f"[SubmitAnswer] ❌ Librosa analysis failed: {str(e)}")
                voice_stats = None
        else:
            print(f"[SubmitAnswer] ⚠️  Skipping Librosa — no WAV file (ffmpeg not available). Install ffmpeg to enable prosody analysis.")

        # 3. Filler Word Analysis (requires transcript)
        try:
            if transcript:
                log_step("Running Filler analysis")
                filler_stats = voice_processor.analyze_fillers(transcript)
        except Exception as e:
            print(f"[SubmitAnswer] ❌ Filler analysis failed: {str(e)}")
            filler_stats = {"count": 0, "details": []}
    else:
        print(f"[SubmitAnswer] ⚠️  No audio file to process — skipping voice analysis.")

    # Fallback to provided transcript if Whisper fails or no audio
    final_transcript, transcript_source = choose_best_transcript(
        transcript,
        placeholder_transcript,
    )
    print(
        f"[SubmitAnswer] 📝 Using {transcript_source} transcript "
        f"(whisper_score={_transcript_quality_score(transcript):.1f}, "
        f"browser_score={_transcript_quality_score(placeholder_transcript):.1f})"
    )

    voice_data = VoiceAnalysis(
        session_id=int(session_id),
        question_id=int(question_id),
        transcript_text=final_transcript,
        pace_wpm=voice_stats.get("pace_wpm", 0) if voice_stats else 0,
        pitch_avg=voice_stats.get("avg_pitch", 0) if voice_stats else 0,
        energy_score=voice_stats.get("energy_score", 0) if voice_stats else 0,
        filler_word_count=filler_stats["count"],
        filler_words_detail=filler_stats["details"],
        clarity_score=voice_stats.get("clarity_score", 0) if voice_stats else 0,
        audio_file_path=wav_path or audio_path,
    )
    db.session.add(voice_data)

    # ── Phase 4: AGGREGATE REAL FACIAL DATA ──────────────────
    # Pull from session_analytics_cache in extensions
    from extensions import session_analytics_cache
    
    session_id_int = int(session_id)
    cached_frames = session_analytics_cache.get(session_id_int, [])
    
    avg_conf = 70.0
    avg_eye  = 75.0
    avg_post = 80.0
    
    if cached_frames:
        avg_conf = sum(f["confidence"] for f in cached_frames) / len(cached_frames)
        avg_eye  = sum(f["eye_contact"] for f in cached_frames) / len(cached_frames)
        avg_post = sum(f["posture"] for f in cached_frames) / len(cached_frames)
        # Clear cache for this session after using it for the question to avoid duplicates 
        # (or keep it if you want session-wide, but question-specific is cleaner)
        session_analytics_cache[session_id_int] = []

    # ── Compute dominant emotion from FACIAL cache (not voice_stats) ────
    dominant_emotion_from_face = "neutral"
    if cached_frames:
        emotions = [f["emotion"] for f in cached_frames if f.get("emotion")]
        if emotions:
            dominant_emotion_from_face = max(set(emotions), key=emotions.count)

    facial_data = FacialAnalysis(
        session_id=session_id_int,
        question_id=int(question_id),
        dominant_emotion=dominant_emotion_from_face,
        confidence_score=round(avg_conf, 1),
        eye_contact_score=round(avg_eye, 1),
        posture_score=round(avg_post, 1),
        emotion_timeline=[],
    )
    db.session.add(facial_data)

    # 4. Semantic Analysis via LLM
    transcript_word_count = len(final_transcript.split()) if final_transcript not in ("No audio detected.", "") else 0
    meaningful_audio = has_meaningful_audio_signal(wav_path or audio_path, voice_stats)
    detected_duration = float((voice_stats or {}).get("duration", 0) or 0)
    no_audio = transcript_word_count == 0 and not meaningful_audio
    too_short_answer = meaningful_audio and detected_duration > 0 and detected_duration < 5
    transcript_unclear = transcript_word_count < 3 and meaningful_audio and not too_short_answer
    eval_source = "fallback"
    eval_reason = "Gemini scoring has not run yet."
    eval_confidence = "low"
    semantic_similarity = None
    matched_question_text = question.question_text
    matched_question_bank_id = question.bank_id

    try:
        if no_audio:
            print("[SubmitAnswer] ⚠️ No meaningful answer audio detected. Returning static silence score.")
            ai_analysis = build_insufficient_answer_analysis("silent", detected_duration)
        elif too_short_answer:
            print(f"[SubmitAnswer] ⚠️ Answer too short ({detected_duration:.1f}s). Returning static short-answer score.")
            ai_analysis = build_insufficient_answer_analysis("too_short", detected_duration)
        elif transcript_unclear:
            print("[SubmitAnswer] ⚠️ Speech captured, but transcript was too weak for reliable semantic scoring. Using fallback scores.")
            ai_analysis = gemini_service._get_default_analysis()
            ai_analysis["feedback"] = (
                "We captured your answer audio, but the transcript was too incomplete for precise AI content scoring. "
                "Showing a fallback score instead of zero so the attempt is not treated as silence."
            )
            ai_analysis["tips"] = [
                "Speak a little slower and closer to the microphone",
                "Wait half a second after pressing record before you begin speaking",
                "Answer in complete sentences so transcription has more context",
            ]
            ai_analysis["hint"] = (
                "Clearer transcription will let the evaluator score relevance, depth, and communication more accurately."
            )
        else:
            prompt = f"""
You are a strict mock interview evaluator. Score the candidate's answer **only** against the QUESTION below — not generic interview advice.

QUESTION (this is what they must address):
\"\"\"{question.question_text}\"\"\"

CONTEXT:
- Role: {session.job_role}
- Difficulty: {session.difficulty}
- Candidate Resume: {session.resume_text[:1000] if session.resume_text else "None"}
- Target Job Description: {session.job_description[:1000] if session.job_description else "None"}
- Transcript is from speech-to-text; judge intent and substance.

SPOKEN ANSWER (transcript):
\"\"\"{final_transcript}\"\"\"

SCORING RUBRIC (apply strictly):
1) **relevance** (0-100): Did they answer *this* question? Penalize heavily if they talk about unrelated topics, answer a different question, ramble without addressing the prompt, or only repeat the question. High scores require clear alignment with what was asked.

2) **depth** (0-100): Specificity — examples, tradeoffs, steps, technologies, metrics, or structured reasoning (e.g. STAR). Penalize vague or purely generic answers with no detail.

3) **communication** (0-100): Clarity and structure of ideas **in the transcript** (logical flow, completeness). Do NOT confuse with microphone volume or voice pitch; those are measured separately.

OUTPUT REQUIREMENTS:
- "feedback": 2-4 sentences. If relevance is low, say explicitly what the question asked for and what was missing or off-topic.
- "tips": exactly 3 short bullet strings to improve *this* answer relative to the question.
- "hint": one concise sentence: what a strong answer to *this specific question* would include.
"""
            log_step(f"Requesting Gemini AI Analysis for Session {session_id}")
            ai_analysis = gemini_service.analyze_answer(prompt)

        eval_source = ai_analysis.pop("_evaluation_source", None)
        eval_reason = ai_analysis.pop("_evaluation_reason", None)
        eval_confidence = ai_analysis.pop("_confidence", eval_confidence)
        semantic_similarity = ai_analysis.pop("_semantic_similarity", None)
        interview_mode = (session.improvement_roadmap or {}).get("interview_mode", "domain")

        if eval_source == "fallback" and interview_mode == "domain":
            dataset_analysis = evaluate_domain_answer(
                question.question_text,
                final_transcript,
                role=session.job_role,
                difficulty=question.difficulty or session.difficulty,
                question_bank_id=question.bank_id,
            )
            if dataset_analysis:
                ai_analysis = dataset_analysis
                eval_source = ai_analysis.pop("_evaluation_source", "domain_dataset")
                eval_reason = ai_analysis.pop("_evaluation_reason", eval_reason)
                eval_confidence = ai_analysis.pop("_confidence", eval_confidence)
                semantic_similarity = ai_analysis.pop("_semantic_similarity", semantic_similarity)

        matched_question_text = ai_analysis.pop("_matched_question_text", question.question_text)
        matched_question_bank_id = ai_analysis.pop("_matched_question_bank_id", question.bank_id)
        if not eval_reason:
            if eval_source == "gemini":
                eval_reason = "Gemini scoring succeeded."
                eval_confidence = eval_confidence or "high"
            elif eval_source == "domain_dataset":
                eval_reason = "Gemini was unavailable, so local fallback scoring evaluated the answer against the answer-backed dataset."
            elif eval_source == "invalid":
                eval_reason = "The spoken answer was invalid or insufficient for normal scoring."
            else:
                eval_reason = "Gemini scoring was unavailable, so fallback scoring was used."
        if transcript_unclear:
            eval_confidence = "low"

        # Extract scores (use `is None` so a legitimate 0 is kept)
        _def_rel = 0 if no_audio else 70
        _def_dep = 0 if no_audio else 65
        _def_com = 0 if no_audio else 75
        relevance = (
            ai_analysis["relevance"]
            if "relevance" in ai_analysis and ai_analysis["relevance"] is not None
            else _def_rel
        )
        depth = (
            ai_analysis["depth"]
            if "depth" in ai_analysis and ai_analysis["depth"] is not None
            else _def_dep
        )
        communication = (
            ai_analysis["communication"]
            if "communication" in ai_analysis and ai_analysis["communication"] is not None
            else _def_com
        )

        if no_audio:
            ai_feedback = (
                ai_analysis.get("feedback")
                or "No meaningful spoken answer was detected, so this attempt was scored as silence."
            )
            tips = ai_analysis.get("tips") or [
                "Check the browser mic permission and input level",
                "Record in a quiet space and wait for the recording indicator before speaking",
                "Finish with Stop only after you have completed your thought",
            ]
            hint = ai_analysis.get("hint") or (
                "Once speech is recognized, scores will reflect how well your answer matches the question asked."
            )
        elif too_short_answer:
            ai_feedback = ai_analysis.get("feedback") or (
                "Your answer was under 5 seconds, so this attempt returns zero."
            )
            tips = ai_analysis.get("tips") or [
                "Speak for at least 5 seconds",
                "Explain your answer instead of stopping after a keyword",
                "Give one example or reason to support your answer",
            ]
            hint = ai_analysis.get("hint") or (
                "A complete answer should include explanation and supporting detail, not just a short phrase."
            )
        elif transcript_unclear:
            eval_reason = eval_reason or "Speech was captured, but the transcript was too incomplete for precise scoring."
            ai_feedback = ai_analysis.get("feedback") or (
                "Speech was detected, but transcription quality was too low for exact semantic scoring."
            )
            tips = ai_analysis.get("tips") or [
                "Speak more clearly into the mic",
                "Use full sentences instead of very short fragments",
                "Reduce background noise before retrying",
            ]
            hint = ai_analysis.get("hint") or (
                "Longer, clearer speech gives the AI enough context to score your answer properly."
            )
        elif eval_source == "domain_dataset":
            ai_feedback = ai_analysis.get("feedback") or (
                "Gemini was unavailable, so local fallback scoring evaluated your answer against the answer-backed dataset."
            )
            tips = ai_analysis.get("tips") or [
                "Answer more directly with the core concepts expected for this question",
                "Add one supporting example or tradeoff",
                "Use the ideal answer hint to expand weak areas",
            ]
            hint = ai_analysis.get("hint") or (
                "The local domain dataset supplied the expected answer points for this question."
            )
        elif eval_source == "fallback":
            ai_feedback = ai_analysis.get("feedback") or (
                "AI scoring was unavailable. Placeholder scores are shown; your audio was still analyzed for voice metrics."
            )
            tips = ai_analysis.get("tips") or [
                "Check Gemini API quota in Google AI Studio",
                "Retry later if you see rate-limit (429) errors",
                "Voice analysis (pace, fillers) still used your recording",
            ]
            hint = ai_analysis.get("hint") or (
                "When the AI service responds, feedback will compare your answer directly to each question."
            )
        else:
            ai_feedback = ai_analysis.get("feedback") or (
                "Your answer was scored against the question for relevance, depth, and clarity of ideas."
            )
            tips = ai_analysis.get("tips") or [
                "Tie examples directly to what the question asked",
                "Add one concrete detail (metric, tool, or outcome) where possible",
                "Structure: claim → reasoning → example",
            ]
            hint = ai_analysis.get("hint") or (
                "Strong answers name specifics and directly address every part of the prompt."
            )

        print(f"✅ [SubmitAnswer] AI Analysis received. Relevance={relevance}, Depth={depth}, Comm={communication}")

    except Exception as e:
        print(f"❌ [SubmitAnswer] AI Analysis Failure: {str(e)}")
        # Ultimate fallback
        relevance = 65
        depth = 60
        communication = 70
        eval_source = "fallback"
        eval_reason = "AI analysis failed unexpectedly, so fallback scoring was used."
        ai_feedback = "AI analysis is currently unavailable. Your answer has been saved."
        tips = ["Check your connection", "Try again later", "Ensure audio is clear"]
        hint = "Review common interview questions for this role."

    overall = round(relevance * 0.4 + depth * 0.3 + communication * 0.3, 1)

    answer_data = AnswerAnalysis(
        session_id=int(session_id),
        question_id=int(question_id),
        relevance_score=relevance,
        depth_score=depth,
        communication_score=communication,
        overall_answer_score=overall,
        ai_feedback=ai_feedback,
        improvement_tips=tips,
        ideal_answer_hint=hint,
    )
    db.session.add(answer_data)
    db.session.commit()

    # ── Adaptive Difficulty & Next Question Generation ──
    next_question_obj = None
    if len(session.questions) < session.num_questions:
        try:
            interview_mode = (session.improvement_roadmap or {}).get("interview_mode", "domain")
            # BUG-05 FIX: Use a local variable for the adaptive difficulty.
            # session.difficulty stores the ORIGINAL difficulty chosen by the user — never mutate it.
            diff_levels = ["Easy", "Medium", "Hard"]
            try:
                curr_diff_idx = diff_levels.index(session.difficulty.capitalize())
            except ValueError:
                curr_diff_idx = 1  # Default to Medium

            # Determine next difficulty based on current performance (local only)
            next_diff = session.difficulty
            if overall > 80 and curr_diff_idx < 2:
                next_diff = diff_levels[curr_diff_idx + 1]
                print(f"🚀 [Adaptive] Performance high ({overall}). Scaling up to {next_diff}.")
            elif overall < 50 and curr_diff_idx > 0:
                next_diff = diff_levels[curr_diff_idx - 1]
                print(f"📉 [Adaptive] Performance low ({overall}). Scaling down to {next_diff}.")

            # Dynamic question generation logic
            next_q_text = "Could you elaborate more on how you'd apply your skills to a similar challenge in this role?" # Absolute fallback
            
            if interview_mode == "resume" and (session.resume_text or session.job_description):
                # Flow A: Hyper-Personalized Contextual Question
                print(f"🧬 [Flow] Generating contextual next question (Resume/JD)")
                try:
                    # Request 3 questions so we have backups if one is a duplicate
                    gen_qs = gemini_service.generate_contextual_questions(
                        session.job_role, next_diff, 3, session.resume_text, session.job_description
                    )
                    for q_candidate in gen_qs:
                        if q_candidate not in session.questions:
                            next_q_text = q_candidate
                            break
                except Exception as ctx_e:
                    print(f"⚠️ [Flow] Contextual generation failed: {ctx_e}. Falling back to bank.")
            elif interview_mode == "hr":
                print("💼 [Flow] Generating next HR question")
                try:
                    next_q_text = gemini_service.generate_mode_question(
                        session.job_role,
                        next_diff,
                        "hr",
                        (session.improvement_roadmap or {}).get("experience_level", "mid"),
                        (session.improvement_roadmap or {}).get("company_target", "FAANG"),
                    )
                except Exception as hr_e:
                    print(f"⚠️ [Flow] HR generation failed: {hr_e}. Falling back to bank.")
            
            # If no contextual question was picked, use static bank (Save LLM Quota!)
            if next_q_text == "Could you elaborate more on how you'd apply your skills to a similar challenge in this role?":
                print(f"🏦 [Flow] Generating next question from static bank")
                next_entry = None
                for candidate_entry in get_domain_question_entries(session.job_role, next_diff):
                    candidate_q = candidate_entry.get("question")
                    if candidate_q and candidate_q not in session.questions:
                        next_entry = candidate_entry
                        next_q_text = candidate_q
                        break
                next_q_bank_id = next_entry.get("id") if next_entry else None
            else:
                next_q_bank_id = None

            # Update session questions list (JSON field)
            new_list = list(session.questions)
            new_list.append(next_q_text)
            session.questions = new_list

            # Save new question record to DB
            new_q = InterviewQuestion(
                session_id=session.id,
                question_text=next_q_text,
                difficulty=next_diff,
                order_num=len(new_list),
                bank_id=next_q_bank_id,
                time_limit_secs=(120 if next_diff == "Easy" else 150 if next_diff == "Medium" else 180)
            )
            db.session.add(new_q)
            db.session.commit()

            next_question_obj = {
                "id": new_q.id,
                "text": new_q.question_text,
                "order": new_q.order_num,
                "difficulty": next_diff,
                "time_limit": new_q.time_limit_secs,
                "bank_id": new_q.bank_id,
                "source": "domain_question_bank_with_answers" if interview_mode == "domain" else interview_mode,
            }
        except Exception as adaptive_e:
            print(f"⚠️ [Adaptive] Question generation failed: {adaptive_e}")

    # BUG-03 FIX: Clean up audio files — deduplicate paths first so we never try to
    # delete the same file twice (audio_path and wav_path can be identical when ffmpeg
    # is unavailable and we fell back to the original .webm for Whisper).
    for _path in set(filter(None, [audio_path, wav_path])):
        try:
            if os.path.exists(_path):
                os.remove(_path)
                print(f"[SubmitAnswer] 🗑️ Cleaned up audio file: {os.path.basename(_path)}")
        except Exception as clean_e:
            print(f"[SubmitAnswer] ⚠️ Could not delete audio file {_path}: {clean_e}")

    return jsonify({
        "question_id": int(question_id),
        "next_question": next_question_obj,
        "voice": {
            "transcript":       voice_data.transcript_text,
            "pace_wpm":         voice_data.pace_wpm,
            "pitch_avg":        voice_data.pitch_avg,
            "energy_score":     voice_data.energy_score,
            "filler_word_count": voice_data.filler_word_count,
            "clarity_score":    voice_data.clarity_score,
        },
        "facial": {
            "dominant_emotion":  facial_data.dominant_emotion,
            "confidence_score":  facial_data.confidence_score,
            "eye_contact_score": facial_data.eye_contact_score,
            "posture_score":     facial_data.posture_score,
        },
        "answer": {
            "relevance_score":      answer_data.relevance_score,
            "depth_score":          answer_data.depth_score,
            "communication_score":  answer_data.communication_score,
            "overall_answer_score": answer_data.overall_answer_score,
            "ai_feedback":          answer_data.ai_feedback,
            "improvement_tips":     answer_data.improvement_tips,
            "ideal_answer_hint":    answer_data.ideal_answer_hint,
            "evaluation_source":    eval_source or "fallback",
            "evaluation_label":     _evaluation_label(eval_source),
            "evaluation_reason":    eval_reason,
            "evaluation_confidence": eval_confidence,
            "semantic_similarity": semantic_similarity,
            "evaluated_question_text": matched_question_text,
            "evaluated_question_bank_id": matched_question_bank_id,
        },
    })

# ══════════════════════════════════════════════════════════════════
#  ROUTE 2b: GET /api/mock/task-status/<task_id> — Async Poll
@mock_bp.route("/task-status/<task_id>", methods=["GET"])
@jwt_required()
def get_task_status(task_id):
    return jsonify({
        "task_id": task_id,
        "status": "disabled",
        "ready": True,
        "successful": False,
        "message": "Async answer processing is disabled in demo mode. Submit answers synchronously.",
    }), 410


@mock_bp.route("/task-result/<task_id>", methods=["GET"])
@jwt_required()
def get_task_result(task_id):
    return jsonify({
        "task_id": task_id,
        "message": "Async answer processing is disabled in demo mode. Results are returned directly by /submit-answer.",
    }), 410





# ══════════════════════════════════════════════════════════════════
#  ROUTE 3: POST /api/mock/end-session — Finalize & compute scores
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/end-session", methods=["POST"])
@jwt_required()
def end_session():
    user_id = get_jwt_identity()
    data = request.json
    session_id = data.get("session_id")

    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    session = MockInterview.query.filter_by(id=int(session_id), user_id=int(user_id)).first()
    if not session:
        return jsonify({"error": "Session not found"}), 404
    if session.status == "completed":
        return jsonify({"error": "Session already completed"}), 400

    # ── Aggregate raw scores (BUG-11 FIX: safe_avg guards ZeroDivisionError) ─────
    answer_analyses = AnswerAnalysis.query.filter_by(session_id=int(session_id)).all()
    voice_analyses  = VoiceAnalysis.query.filter_by(session_id=int(session_id)).all()
    facial_analyses = FacialAnalysis.query.filter_by(session_id=int(session_id)).all()
    answered_count  = len(answer_analyses)
    expected_count  = max(session.num_questions or 0, len(session.questions or []), answered_count, 1)

    def safe_avg(items, fn):
        valid = [fn(x) for x in items if fn(x) is not None]
        return sum(valid) / len(valid) if valid else 0.0

    def clamp_score(value, low=0.0, high=100.0):
        return round(max(low, min(high, value)), 1)

    def pace_quality_score(pace_wpm):
        if pace_wpm <= 0:
            return 0.0
        ideal_center = 135.0
        deviation = abs(pace_wpm - ideal_center)
        return clamp_score(100.0 - deviation * 1.3, 35.0, 100.0)

    avg_relevance   = safe_avg(answer_analyses, lambda a: a.relevance_score)
    avg_depth       = safe_avg(answer_analyses, lambda a: a.depth_score)
    avg_comm        = safe_avg(answer_analyses, lambda a: a.communication_score)
    avg_ans_overall = safe_avg(answer_analyses, lambda a: a.overall_answer_score)

    avg_pace        = safe_avg(voice_analyses,  lambda v: v.pace_wpm)
    avg_clarity     = safe_avg(voice_analyses,  lambda v: v.clarity_score)
    total_fillers   = sum(v.filler_word_count or 0 for v in voice_analyses)
    n_voice         = len(voice_analyses) or 1
    avg_fillers_per_q = total_fillers / n_voice

    avg_confidence  = safe_avg(facial_analyses, lambda f: f.confidence_score)
    avg_eye_contact = safe_avg(facial_analyses, lambda f: f.eye_contact_score)
    avg_posture     = safe_avg(facial_analyses, lambda f: f.posture_score)
    completion_rate = round((answered_count / expected_count) * 100, 1)

    # ─────────────────────────────────────────────────────────────
    #  5-PILLAR SCORING SYSTEM
    # ─────────────────────────────────────────────────────────────
    # Pillar 1 — Content Quality  (45%)
    pillar_content = clamp_score(
        avg_relevance * 0.42 +
        avg_depth * 0.33 +
        avg_ans_overall * 0.25
    ) if answered_count else 0.0

    # Pillar 2 — Communication    (23%)
    filler_penalty = min(18.0, max(0.0, (avg_fillers_per_q - 2) * 4))
    comm_from_voice = max(0.0, avg_clarity - filler_penalty)
    pace_score = pace_quality_score(avg_pace)
    pillar_comm = (
        clamp_score(avg_comm * 0.55 + comm_from_voice * 0.30 + pace_score * 0.15)
        if (avg_comm or comm_from_voice or pace_score)
        else 0.0
    )

    # Pillar 3 — Presence         (15%)
    pillar_presence = (
        clamp_score(avg_confidence * 0.45 + avg_eye_contact * 0.35 + avg_posture * 0.20)
        if facial_analyses
        else 0.0
    )

    # Pillar 4 — Consistency      (10%)
    if answered_count >= 2:
        import statistics as _stats
        scores = [a.overall_answer_score or 0 for a in answer_analyses]
        pillar_consistency = clamp_score(100.0 - _stats.stdev(scores) * 2.2, 20.0, 100.0)
    elif answered_count == 1:
        pillar_consistency = clamp_score(avg_ans_overall)
    else:
        pillar_consistency = 0.0

    # Pillar 5 — Completion / Session Coverage (7%)
    pillar_completion = clamp_score(completion_rate)

    pillar_values = {
        "content_quality":    pillar_content,
        "communication":      pillar_comm,
        "presence":           pillar_presence,
        "consistency":        pillar_consistency,
        "improvement_trend":  pillar_completion,
    }
    total_score = round(
        pillar_content      * 0.45 +
        pillar_comm         * 0.23 +
        pillar_presence     * 0.15 +
        pillar_consistency  * 0.10 +
        pillar_completion   * 0.07,
        1
    )

    # ── Letter Grade ──────────────────────────────────────────
    def to_grade(s):
        s = s or 0
        if s >= 90: return "A+"
        if s >= 80: return "A"
        if s >= 70: return "B+"
        if s >= 65: return "B"
        if s >= 50: return "C"
        return "D"

    overall_grade = to_grade(total_score)

    # ── Smart roadmap from real scores ────────────────────────
    strengths, areas, actions = [], [], []

    if pillar_content >= 75:
        strengths.append(f"Strong answer content — {round(avg_relevance)}% relevance, {round(avg_depth)}% depth")
    else:
        areas.append(f"Answer depth needs work ({round(avg_depth)}%). Use more concrete examples.")
        actions.append("Prepare 3 STAR stories specific to your target role before every session")

    if pillar_comm >= 70:
        strengths.append("Clear and articulate communication throughout the session")
    else:
        if avg_fillers_per_q > 3:
            areas.append(f"High filler usage ({round(avg_fillers_per_q, 1)}/answer). Pause instead of saying 'um'/'uh'.")
            actions.append("Record yourself and count fillers — awareness alone reduces them by ~40%")
        if avg_clarity < 60:
            areas.append("Speech clarity is low — enunciate key terms more deliberately")
            actions.append("Practise slow, deliberate speech: key terms at 20% slower pace than casual conversation")

    if pillar_presence >= 70:
        strengths.append(f"Good on-camera presence — {round(avg_eye_contact)}% eye contact")
    else:
        if facial_analyses and avg_eye_contact < 65:
            areas.append(f"Low eye contact ({round(avg_eye_contact)}%). Look directly at the camera lens.")
            actions.append("Stick a small arrow/sticker above your camera lens as a visual reminder")
        if facial_analyses and avg_confidence < 60:
            areas.append(f"Low confidence signals ({round(avg_confidence)}%) — sit upright and pause before answering")
        if not facial_analyses:
            areas.append("Camera-based presence data was limited, so body-language feedback is incomplete")
            actions.append("Keep the camera on during answer recording for stronger posture and eye-contact scoring")

    if pillar_consistency >= 75:
        strengths.append("Consistent performance across all questions — steady energy throughout")
    else:
        areas.append("Score variance was high — some questions much stronger than others")
        actions.append("Before each question, take a 2-second breath and reset your posture")

    if pillar_completion >= 90:
        strengths.append(f"You completed {answered_count} out of {expected_count} questions with stable coverage across the session")
    elif pillar_completion < 70:
        areas.append(f"Only {answered_count} of {expected_count} questions were completed, which lowered the final readiness score")
        actions.append("Finish every question in the full session to unlock a more accurate final report")

    if len(actions) < 2:
        actions += [
            "Research company-specific interview patterns before the real interview",
            "Do one timed mock session per day for the next 2 weeks",
        ]

    roadmap = {
        "overall_verdict": (
            "Excellent"         if total_score >= 80 else
            "Strong"            if total_score >= 70 else
            "Good"              if total_score >= 60 else
            "Needs Improvement"
        ),
        "letter_grade":      overall_grade,
        "strengths":         strengths[:4],
        "areas_to_improve":  areas[:4],
        "action_items":      actions[:4],
        "pillars":           pillar_values,
        "score_breakdown": {
            "avg_relevance":   round(avg_relevance, 1),
            "avg_depth":       round(avg_depth, 1),
            "avg_comm":        round(avg_comm, 1),
            "avg_clarity":     round(avg_clarity, 1),
            "avg_confidence":  round(avg_confidence, 1),
            "avg_eye_contact": round(avg_eye_contact, 1),
            "avg_posture":     round(avg_posture, 1),
            "total_fillers":   total_fillers,
            "avg_pace_wpm":    round(avg_pace, 1),
            "answered_questions": answered_count,
            "expected_questions": expected_count,
            "completion_rate": completion_rate,
        },
    }

    # ── Update session ────────────────────────────────────────
    session.total_score = total_score
    session.status      = "completed"
    session.improvement_roadmap = roadmap
    session.feedback = [
        {
            "question_id":   a.question_id,
            "overall_score": a.overall_answer_score,
            "feedback":      a.ai_feedback,
            "grade":         to_grade(a.overall_answer_score),
        }
        for a in answer_analyses
    ]
    db.session.commit()

    return jsonify({
        "session_id":   session.id,
        "total_score":  total_score,
        "letter_grade": overall_grade,
        "status":       "completed",
        "pillars":      pillar_values,
        "summary": {
            "avg_answer_score":   round(avg_ans_overall, 1),
            "avg_clarity":        round(avg_clarity, 1),
            "avg_pace_wpm":       round(avg_pace, 1),
            "total_filler_words": total_fillers,
            "avg_confidence":     round(avg_confidence, 1),
            "avg_eye_contact":    round(avg_eye_contact, 1),
            "avg_posture":        round(avg_posture, 1),
            "answered_questions": answered_count,
            "expected_questions": expected_count,
            "completion_rate":    completion_rate,
        },
        "roadmap": roadmap,
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 4: GET /api/mock/report/<id> — Full session report
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>", methods=["GET"])
@jwt_required()
def get_report(session_id):
    user_id = get_jwt_identity()

    report_data = _build_session_report_payload(session_id, int(user_id))
    if not report_data:
        return jsonify({"error": "Session not found"}), 404
    report_data.pop("session_model", None)
    return jsonify(report_data)



# ══════════════════════════════════════════════════════════════════
#  ROUTE 5: GET /api/mock/history — User's past sessions
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/history", methods=["GET"])
@jwt_required()
def get_history():
    user_id = get_jwt_identity()
    sessions = MockInterview.query \
        .filter_by(user_id=int(user_id)) \
        .order_by(MockInterview.created_at.desc()) \
        .all()

    return jsonify({
        "sessions": [
            {
                "id":             s.id,
                "job_role":       s.job_role,
                "difficulty":     s.difficulty,
                "total_score":    s.total_score,
                "status":         s.status,
                "num_questions":  s.num_questions,
                "feedback_style": s.feedback_style,
                "created_at":     s.created_at.isoformat() if s.created_at else None,
                "verdict":        (s.improvement_roadmap or {}).get("overall_verdict", "Pending"),
            }
            for s in sessions
        ]
    })


# ══════════════════════════════════════════════════════════════════
#  ROUTE 6: GET /api/mock/report/<id>/pdf — PDF download (Phase 5)
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>/pdf", methods=["GET"])
@jwt_required()
def download_pdf(session_id):
    user_id = get_jwt_identity()

    report_data = _build_session_report_payload(session_id, int(user_id))
    if not report_data:
        return jsonify({"error": "Session not found"}), 404
    pdf_file = _generate_report_pdf(report_data)
    session = report_data["session"]
    filename = f"hireiq-interview-report-{session_id}.pdf"
    return send_file(
        pdf_file,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=filename,
        max_age=0,
    )


# ══════════════════════════════════════════════════════════════════
#  ROUTE 7: GET /api/mock/report/<id>/hint — Generate model answer
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/report/<int:session_id>/hint", methods=["GET"])
@jwt_required()
def get_hint(session_id):
    question_text = request.args.get("question_text")
    role          = request.args.get("role")
    difficulty    = request.args.get("difficulty")

    if not question_text:
        return jsonify({"error": "question_text is required"}), 400

    try:
        log_step(f"Generating model answer for question in Session {session_id}")
        hint_data = gemini_service.generate_hint(question_text, role, difficulty)
        return jsonify(hint_data), 200
    except Exception as e:
        print(f"❌ [GetHint] AI Generation Failure: {str(e)}")
        return jsonify({"hint": "Could not generate hint at this time. Focus on the core requirements of the role."}), 500


# ══════════════════════════════════════════════════════════════════
#  ROUTE 8: POST /api/mock/analyze-face — Facial emotion analysis
# ══════════════════════════════════════════════════════════════════

@mock_bp.route("/analyze-face", methods=["POST"])
@jwt_required(optional=True)
def analyze_face():
    from services.facial_analyzer import facial_analyzer

    data = request.json
    frame_base64 = data.get("frame")

    if not frame_base64:
        return jsonify({"error": "frame (base64) is required"}), 400

    result = facial_analyzer.analyze_frame(frame_base64)

    return jsonify({
        "emotion":         result.get("emotion", "neutral"),
        "raw_emotion":     result.get("raw_emotion", "neutral"),
        "confidence":      result.get("confidence", 50.0),
        "eye_contact":     result.get("eye_contact", 70.0),
        "looking_at_camera": result.get("looking_at_camera", True),
        "posture_score":   result.get("posture_score", 70.0),
        "emotion_scores":  result.get("emotion_scores", {}),
        "analysis_type":   result.get("analysis_type", "simulated"),
    })
