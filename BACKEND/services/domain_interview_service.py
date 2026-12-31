import json
import os
import random
import re
from difflib import SequenceMatcher
from services.evaluator_service import evaluator_service


DATASET_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..",
    "DATA",
    "domain_question_bank_with_answers.json",
)

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "do", "does", "for", "from",
    "how", "i", "in", "is", "it", "of", "on", "or", "that", "the", "their", "this",
    "to", "what", "when", "why", "with", "you", "your",
}

_NOISE_WORDS = {
    "hello", "hellow", "helo", "hi", "hey", "test", "testing", "mic", "microphone",
    "audio", "check", "ok", "okay", "yes", "no", "hmm", "um", "uh", "ah",
}

_SYNONYM_GROUPS = [
    {"availability", "reliability", "uptime", "resilience"},
    {"scalability", "scale", "scaling", "grow", "growth"},
    {"traffic", "request", "requests", "load"},
    {"distribution", "distribute", "spread", "balance", "balancing", "route", "routing"},
    {"server", "servers", "node", "nodes", "instance", "instances", "machine", "machines"},
    {"health", "healthy", "unhealthy", "check", "checks", "heartbeat"},
    {"bottleneck", "overload", "overloaded", "congestion"},
    {"insert", "insertion", "add", "append"},
    {"delete", "deletion", "remove", "removal"},
    {"random", "direct", "indexed"},
    {"access", "lookup", "read"},
    {"pointer", "pointers", "reference", "references", "link", "links"},
    {"contiguous", "continuous", "adjacent"},
    {"queue", "fifo"},
    {"stack", "lifo", "recursion", "recursive"},
    {"stateless", "statele"},
    {"resource", "resources", "uri", "url", "endpoint", "endpoints"},
    {"verb", "verbs", "method", "methods", "get", "post", "put", "patch", "delete"},
]


def _normalize_text(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def _normalize_token(token: str) -> str:
    token = (token or "").lower().strip()
    if len(token) > 5 and token.endswith("ing"):
        token = token[:-3]
    elif len(token) > 4 and token.endswith("ed"):
        token = token[:-2]
    elif len(token) > 4 and token.endswith("es"):
        token = token[:-2]
    elif len(token) > 3 and token.endswith("s"):
        token = token[:-1]
    return token


def _tokenize(text: str) -> list[str]:
    return [_normalize_token(token) for token in re.findall(r"[a-z0-9]+", (text or "").lower())]


def _expand_tokens(tokens: set[str]) -> set[str]:
    expanded = set(tokens)
    for group in _SYNONYM_GROUPS:
        if expanded & group:
            expanded |= group
    return expanded


def _token_match_ratio(term_tokens: list[str], transcript_tokens: set[str]) -> float:
    if not term_tokens:
        return 0.0

    expanded_transcript_tokens = _expand_tokens(set(transcript_tokens))
    ratios = []
    for token in term_tokens:
        if token in expanded_transcript_tokens:
            ratios.append(1.0)
            continue

        best = 0.0
        for candidate in expanded_transcript_tokens:
            if not candidate:
                continue
            similarity = SequenceMatcher(None, token, candidate).ratio()
            if similarity > best:
                best = similarity
        ratios.append(best if best >= 0.78 else 0.0)

    return sum(ratios) / len(term_tokens)


def _keyword_overlap(term: str, transcript_tokens: set[str], transcript_text: str) -> bool:
    normalized_term = _normalize_text(term)
    if not normalized_term:
        return False

    if normalized_term in transcript_text:
        return True

    raw_term_tokens = re.findall(r"[A-Za-z0-9]+", term or "")
    if len(raw_term_tokens) >= 2:
        acronym = "".join(part[0] for part in raw_term_tokens if part).lower()
        if len(acronym) >= 2 and acronym in transcript_tokens:
            return True

    acronym_matches = re.findall(r"\(([A-Za-z]{2,})\)", term or "")
    for acronym in acronym_matches:
        if _normalize_token(acronym) in transcript_tokens:
            return True

    term_tokens = [token for token in _tokenize(normalized_term) if token not in _STOPWORDS]
    if not term_tokens:
        return False

    return _token_match_ratio(term_tokens, transcript_tokens) >= 0.6


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> int:
    return int(round(max(low, min(high, value))))


def _meaningful_tokens(tokens: list[str]) -> list[str]:
    return [
        token for token in tokens
        if len(token) > 1 and token not in _STOPWORDS and token not in _NOISE_WORDS
    ]


def _invalid_domain_result(entry: dict, question_text: str, reason: str) -> dict:
    topic = entry.get("topic") or "the core concept"
    if reason == "too_short_or_noise":
        feedback = (
            "Local fallback scoring detected an invalid or insufficient answer. "
            f"The response did not include enough meaningful {topic} content to evaluate."
        )
        tips = [
            "Give a complete answer instead of repeating a greeting or filler word.",
            "Name at least two concepts directly related to the question.",
            "Use a short structure: definition, how it works, and one example.",
        ]
    else:
        feedback = (
            f"Local fallback scoring detected that the answer was off-topic for the expected {topic} concepts. "
            "It did not overlap with the question or the answer-backed dataset."
        )
        tips = [
            "Answer the exact question being asked.",
            "Use the core terms from the topic before adding examples.",
            "Add one concrete technical detail or tradeoff.",
        ]

    return {
        "relevance": 2,
        "depth": 0,
        "communication": 5,
        "feedback": feedback,
        "tips": tips,
        "hint": entry.get("ideal_answer") or "Answer with the core concepts, explanation, and one supporting example.",
        "_evaluation_source": "domain_dataset",
        "_evaluation_reason": "Invalid or insufficient answer." if reason == "too_short_or_noise" else "Off-topic answer.",
        "_confidence": "low",
        "_matched_question_text": entry.get("question") or question_text,
        "_matched_question_bank_id": entry.get("id"),
    }


def _blend_score(primary: float, secondary: float | None, primary_weight: float = 0.7) -> float:
    if secondary is None:
        return primary
    return (primary * primary_weight) + (secondary * (1.0 - primary_weight))


def _load_dataset() -> list[dict]:
    try:
        with open(DATASET_PATH, "r", encoding="utf-8") as file_obj:
            data = json.load(file_obj)
            return data if isinstance(data, list) else []
    except Exception as exc:
        print(f"[DomainDataset] Failed to load dataset: {exc}")
        return []


DOMAIN_QUESTION_BANK = _load_dataset()


def get_domain_question_entries(role: str, difficulty: str) -> list[dict]:
    role_key = _normalize_text(role)
    difficulty_key = _normalize_text(difficulty)
    return [
        item for item in DOMAIN_QUESTION_BANK
        if _normalize_text(item.get("role")) == role_key
        and _normalize_text(item.get("difficulty")) == difficulty_key
    ]


def get_domain_question_entry_by_id(question_id: str | None) -> dict | None:
    normalized_id = _normalize_text(question_id)
    if not normalized_id:
        return None

    for item in DOMAIN_QUESTION_BANK:
        if _normalize_text(item.get("id")) == normalized_id:
            return item
    return None


def get_domain_questions(role: str, difficulty: str, num_questions: int, exclude_questions=None) -> list[str]:
    exclude_normalized = {_normalize_text(question) for question in (exclude_questions or [])}
    entries = [
        item for item in get_domain_question_entries(role, difficulty)
        if _normalize_text(item.get("question")) not in exclude_normalized
    ]
    if not entries:
        return []

    chosen = random.sample(entries, min(num_questions, len(entries)))
    return [item["question"] for item in chosen if item.get("question")]


def find_domain_question_entry(question_text: str, role: str | None = None, difficulty: str | None = None) -> dict | None:
    normalized_question = _normalize_text(question_text)
    if not normalized_question:
        return None

    role_key = _normalize_text(role) if role else None
    difficulty_key = _normalize_text(difficulty) if difficulty else None

    exact_matches = []
    for item in DOMAIN_QUESTION_BANK:
        if _normalize_text(item.get("question")) != normalized_question:
            continue
        if role_key and _normalize_text(item.get("role")) != role_key:
            continue
        if difficulty_key and _normalize_text(item.get("difficulty")) != difficulty_key:
            continue
        exact_matches.append(item)

    if exact_matches:
        return exact_matches[0]

    candidate_pool = DOMAIN_QUESTION_BANK
    if role_key or difficulty_key:
        filtered_pool = []
        for item in DOMAIN_QUESTION_BANK:
            if role_key and _normalize_text(item.get("role")) != role_key:
                continue
            if difficulty_key and _normalize_text(item.get("difficulty")) != difficulty_key:
                continue
            filtered_pool.append(item)
        if filtered_pool:
            candidate_pool = filtered_pool

    question_tokens = {
        token for token in _tokenize(question_text)
        if len(token) > 2 and token not in _STOPWORDS
    }
    best_match = None
    best_score = 0.0
    for item in candidate_pool:
        item_tokens = {
            token for token in _tokenize(item.get("question", ""))
            if len(token) > 2 and token not in _STOPWORDS
        }
        if not item_tokens or not question_tokens:
            continue
        overlap = len(question_tokens & item_tokens)
        score = overlap / max(len(question_tokens | item_tokens), 1)
        if score > best_score:
            best_score = score
            best_match = item

    if best_match and best_score >= 0.18:
        return best_match

    for item in DOMAIN_QUESTION_BANK:
        if _normalize_text(item.get("question")) == normalized_question:
            return item
    return None


def evaluate_domain_answer(
    question_text: str,
    transcript: str,
    *,
    role: str | None = None,
    difficulty: str | None = None,
    question_bank_id: str | None = None,
) -> dict | None:
    entry = get_domain_question_entry_by_id(question_bank_id)
    if not entry:
        entry = find_domain_question_entry(question_text, role=role, difficulty=difficulty)
    cleaned_transcript = (transcript or "").strip()

    if not entry or not cleaned_transcript:
        return None

    transcript_text = _normalize_text(cleaned_transcript)
    transcript_token_list = _tokenize(cleaned_transcript)
    transcript_tokens = set(transcript_token_list)
    transcript_word_count = len(transcript_token_list)
    sentence_count = max(1, len(re.findall(r"[.!?]+", cleaned_transcript)))
    meaningful = _meaningful_tokens(transcript_token_list)

    if not meaningful or (transcript_word_count <= 4 and len(set(meaningful)) <= 1):
        return _invalid_domain_result(entry, question_text, "too_short_or_noise")

    keyword_items = entry.get("keywords") or []
    total_weight = sum(max(float(item.get("weight", 0) or 0), 0.0) for item in keyword_items) or 1.0
    matched_keywords = []
    missing_keywords = []
    matched_weight = 0.0

    for item in keyword_items:
        term = (item.get("term") or "").strip()
        weight = max(float(item.get("weight", 0) or 0), 0.0)
        normalized_term = _normalize_text(term)
        term_tokens = [token for token in _tokenize(normalized_term) if token not in _STOPWORDS]
        ratio = 1.0 if _keyword_overlap(term, transcript_tokens, transcript_text) else _token_match_ratio(term_tokens, transcript_tokens)
        ratio = max(0.0, min(1.0, ratio))
        matched_weight += weight * ratio
        if ratio >= 0.6:
            matched_keywords.append(term)
        else:
            missing_keywords.append((term, weight * (1 - ratio)))

    keyword_score = (matched_weight / total_weight) * 100

    ideal_tokens = {
        token for token in _tokenize(entry.get("ideal_answer", ""))
        if len(token) > 3 and token not in _STOPWORDS
    }
    question_tokens = {
        token for token in _tokenize(question_text)
        if len(token) > 2 and token not in _STOPWORDS
    }
    topic_tokens = {
        token for token in _tokenize(entry.get("topic", ""))
        if len(token) > 2 and token not in _STOPWORDS
    }

    semantic_result = evaluator_service.evaluate_answer(
        cleaned_transcript,
        entry.get("ideal_answer", ""),
        question_text=question_text,
    )
    semantic_similarity = None
    semantic_relevance = None
    semantic_depth = None
    semantic_comm = None
    if semantic_result:
        semantic_similarity = float(semantic_result.get("similarity_score", 0.0) or 0.0)
        semantic_relevance = float(semantic_result.get("relevance", 0.0) or 0.0)
        semantic_depth = float(semantic_result.get("depth", 0.0) or 0.0)
        semantic_comm = float(semantic_result.get("communication", 0.0) or 0.0)

    if ideal_tokens:
        ideal_overlap = (len(ideal_tokens & transcript_tokens) / max(min(len(ideal_tokens), 12), 1)) * 100
    else:
        ideal_overlap = 0.0

    if question_tokens:
        question_overlap = (len(question_tokens & transcript_tokens) / len(question_tokens)) * 100
    else:
        question_overlap = 0.0

    if topic_tokens:
        topic_overlap = (len(topic_tokens & transcript_tokens) / len(topic_tokens)) * 100
    else:
        topic_overlap = 0.0

    concept_alignment = max(keyword_score, ideal_overlap, question_overlap, topic_overlap, semantic_similarity or 0.0)
    if concept_alignment < 8:
        return _invalid_domain_result(entry, question_text, "off_topic")

    length_score = min(transcript_word_count / 80, 1.0) * 100
    sentence_score = min(sentence_count / 4, 1.0) * 100
    structure_score = min(transcript_word_count / 45, 1.0) * 100
    communication_ceiling = 95 if concept_alignment >= 45 else 55 if concept_alignment >= 20 else 30
    local_relevance = (
        keyword_score * 0.45 +
        ideal_overlap * 0.20 +
        question_overlap * 0.25 +
        topic_overlap * 0.10
    )
    local_depth = (
        keyword_score * 0.32 +
        ideal_overlap * 0.28 +
        length_score * 0.20 +
        structure_score * 0.10 +
        question_overlap * 0.10
    )
    local_communication = min(
        communication_ceiling,
        length_score * 0.22 +
        sentence_score * 0.12 +
        structure_score * 0.20 +
        ideal_overlap * 0.16 +
        question_overlap * 0.12 +
        keyword_score * 0.18,
    )

    relevance = _clamp(_blend_score(local_relevance, semantic_relevance, 0.65), 0, 97)
    depth = _clamp(_blend_score(local_depth, semantic_depth, 0.70), 0, 96)
    communication = _clamp(
        _blend_score(local_communication, semantic_comm, 0.75),
        0,
        95,
    )

    low_confidence = transcript_word_count < 10 or (semantic_similarity is not None and semantic_similarity < 30)
    if semantic_similarity is not None and semantic_similarity < 15 and question_overlap < 20 and keyword_score < 20:
        relevance = min(relevance, 18)
        depth = min(depth, 15)
        communication = min(communication, 25)
    elif relevance < 25:
        depth = min(depth, 25)
        communication = min(communication, 35)
    elif relevance < 40:
        depth = min(depth, 40)
        communication = min(communication, 50)

    if low_confidence:
        communication = min(communication, 45)

    communication = _clamp(
        min(
            communication,
            45 if low_confidence else 95,
        ),
        0,
        95,
    )

    top_missing = [term for term, _ in sorted(missing_keywords, key=lambda item: item[1], reverse=True)[:3] if term]
    topic = entry.get("topic") or "the core concept"
    matched_count = len(matched_keywords)
    total_keywords = len(keyword_items)

    if matched_count == total_keywords and total_keywords > 0:
        feedback = (
            f"Quota fallback used the local domain dataset and your answer covered the key {topic} points well. "
            f"You matched all {total_keywords} expected concept areas and stayed aligned with the question."
        )
    elif matched_count > 0:
        feedback = (
            f"Quota fallback used the local domain dataset and your answer was partially aligned with the expected {topic} points. "
            f"You covered {matched_count} of {total_keywords} key concept areas, but more detail would make the answer stronger."
        )
    else:
        feedback = (
            f"Quota fallback used the local domain dataset, but your answer missed most of the expected {topic} concepts. "
            "Try answering more directly with the core definitions, tradeoffs, or steps the question is asking for."
        )

    if low_confidence:
        feedback += " The transcript had limited semantic evidence, so the fallback evaluator kept the score conservative."

    tips = []
    if top_missing:
        tips.append(f"Cover these missing concepts explicitly: {', '.join(top_missing[:2])}.")
    if transcript_word_count < 35:
        tips.append("Add one concrete example or tradeoff so the answer has more depth.")
    if low_confidence:
        tips.append("Use clearer, more direct language tied to the question so semantic relevance is obvious.")
    tips.append("Use a simple structure: direct answer, explanation, then one supporting detail.")
    tips = tips[:3]

    return {
        "relevance": relevance,
        "depth": depth,
        "communication": communication,
        "feedback": feedback,
        "tips": tips,
        "hint": entry.get("ideal_answer") or "Answer with the core concepts, explanation, and one supporting example.",
        "_evaluation_source": "domain_dataset",
        "_evaluation_reason": (
            "Local fallback used semantic relevance plus domain keywords because Gemini was unavailable."
            if semantic_result
            else "Local fallback scored the answer against the answer-backed domain dataset."
        ),
        "_confidence": "low" if low_confidence else "medium",
        "_semantic_similarity": round(semantic_similarity, 1) if semantic_similarity is not None else None,
        "_matched_question_text": entry.get("question") or question_text,
        "_matched_question_bank_id": entry.get("id"),
    }
