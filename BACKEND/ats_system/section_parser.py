import re
from .config import SECTION_HEADERS, EDUCATION_SCORES


def detect_sections(text):
    """
    Split resume text into named sections.
    Returns a dict like:
    {
        "education": "...",
        "experience": "...",
        "skills": "...",
        "projects": "...",
        "certifications": "...",
        "summary": "...",
        "other": "..."
    }
    """
    if not text:
        return {"other": ""}

    lines = text.split("\n")
    sections = {}
    current_section = "other"
    sections[current_section] = []

    for line in lines:
        stripped = line.strip().lower()

        # Check if this line is a section header
        detected = _match_section_header(stripped)
        if detected:
            current_section = detected
            if current_section not in sections:
                sections[current_section] = []
            continue

        if current_section not in sections:
            sections[current_section] = []
        sections[current_section].append(line)

    # Join lines back into text
    result = {}
    for section, lines_list in sections.items():
        result[section] = "\n".join(lines_list).strip()

    # Ensure all standard sections exist
    for section_name in SECTION_HEADERS:
        if section_name not in result:
            result[section_name] = ""

    if "other" not in result:
        result["other"] = ""

    return result


def _match_section_header(line):
    """Check if a line matches any known section header."""
    # Remove common formatting chars
    cleaned = re.sub(r"[:\-_|#*=]", "", line).strip()

    if len(cleaned) < 2 or len(cleaned) > 50:
        return None

    for section_name, keywords in SECTION_HEADERS.items():
        for keyword in keywords:
            if cleaned == keyword or cleaned.startswith(keyword + " "):
                return section_name

    return None


def extract_education_level(text):
    """
    Detect the highest education level from resume text.
    Returns (level_name, score).
    """
    text_lower = text.lower()
    best_score = 0
    best_level = "unknown"

    for degree, score in EDUCATION_SCORES.items():
        if degree in text_lower and score > best_score:
            best_score = score
            best_level = degree

    return best_level, best_score


def extract_certifications(text):
    """Extract certification-like entries from text."""
    certs = []
    cert_patterns = [
        r"(?:certified|certification|certificate)\s+(?:in\s+)?([a-zA-Z\s\-\+\.]+)",
        r"(aws\s+(?:certified|solutions?\s+architect|developer|sysops)[\w\s\-]*)",
        r"(azure\s+(?:fundamentals|administrator|developer|solutions?\s+architect)[\w\s\-]*)",
        r"(google\s+cloud\s+(?:certified|professional|associate)[\w\s\-]*)",
        r"(pmp|prince2|itil|comptia|cissp|ccna|ccnp|cka|ckad)",
        r"(scrum\s+master|product\s+owner|safe\s+agilist)",
    ]

    text_lower = text.lower()
    for pattern in cert_patterns:
        matches = re.findall(pattern, text_lower)
        for match in matches:
            cert = match.strip()
            if len(cert) > 2:
                certs.append(cert)

    return list(set(certs))


def count_projects(text):
    """Estimate number of projects mentioned."""
    indicators = [
        r"project\s*\d",
        r"project\s*:",
        r"•\s*\w",
        r"-\s+\w+.*(?:built|developed|created|designed|implemented)",
    ]

    count = 0
    for pattern in indicators:
        count += len(re.findall(pattern, text.lower()))

    return max(count, 0)


def has_section(sections, section_name):
    """Check if a resume has meaningful content in a section."""
    content = sections.get(section_name, "")
    return len(content.strip()) > 10


def calculate_section_score(sections):
    """
    Score the resume structure/formatting quality (0-100).
    Awards points for having proper sections.
    """
    score = 0
    section_points = {
        "summary": 10,
        "education": 20,
        "experience": 25,
        "skills": 25,
        "projects": 10,
        "certifications": 10,
    }

    for section_name, points in section_points.items():
        if has_section(sections, section_name):
            score += points

    return min(score, 100)
