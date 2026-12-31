"""
services/fake_job_service.py — Fake Job Detection Engine v3

11-Layer Real-Time Detection Pipeline:
  1.  parsing        – structured field extraction
  2.  nlp            – regex pattern matching (8 categories, 28+ patterns)
  3.  whois          – domain WHOIS age verification
  4.  company_api    – live company footprint verification
  5.  company        – name / domain verification
  6.  salary_bench   – dynamic salary benchmarking vs market data
  7.  salary         – anomaly detection vs static limits
  8.  contact        – email domain + messaging channel checks
  9.  phishing       – link safety & malware detection
  10. pattern        – Claude AI deep semantic analysis
  11. scoring        – weighted composite risk score

Results streamed live via Flask-SocketIO + Eventlet.
"""

import re
import json
import time
import requests
from services.public_web import fetch_public
import tldextract
from datetime import datetime, timezone
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from services.gemini_service import gemini_service
from extensions import socketio, db
from models.scan_history import ScanHistory

# Try importing python-whois (graceful fallback if unavailable)
try:
    import whois as python_whois
    WHOIS_AVAILABLE = True
except ImportError:
    WHOIS_AVAILABLE = False


# ══════════════════════════════════════════════════════════════════
#  CONSTANTS
# ══════════════════════════════════════════════════════════════════

# Dimension weights (must sum to 1.0)
WEIGHTS = {
    "language":     0.14,
    "salary":       0.12,
    "company":      0.14,
    "contact":      0.10,
    "requirements": 0.08,
    "urgency":      0.08,
    "data":         0.08,
    "domain_age":   0.10,
    "phishing":     0.08,
    "salary_bench": 0.08,
}

# Scam taxonomy for LLM context
SCAM_TAXONOMY = [
    "Advance Fee Fraud – upfront payment before employment",
    "Phishing – data harvesting under job application pretext",
    "Ghost Job – fake listing to collect candidate resumes/data",
    "Money Mule Recruitment – recruit for illegal fund transfers",
    "Pyramid / MLM scheme disguised as sales employment",
    "Work-From-Home scam with unrealistic earning promises",
    "Identity Theft via overly detailed application form",
    "Commission-only fraud with non-existent products",
]

# Regex patterns for red-flag detection (28+ patterns, 8 categories)
PATTERNS = [
    {
        "re": r"urgent(ly)?|limited time|limited vacancies|act now|only \d+ spots?|first come first|apply (today|now|immediately|fast)|don['\u2019]t miss",
        "flag": "Unusual urgency / pressure tactics",
        "severity": "high",
        "category": "Psychological Pressure",
    },
    {
        # Regex to match payment requests, but uses a non-greedy group for context check
        "re": r"(?<!never\s)(?<!not\s)(?<!does\snot\s)(?<!don't\s)(?<!don\u2019t\s)(?<!should\snot\s)(?:pay|send|transfer|deposit).{0,30}(?:fee|money|amount|cost)|registration fee|training (fee|cost|charge)|starter kit|equipment (purchase|fee)|investment required|admin fee",
        "flag": "Upfront payment or fee required",
        "severity": "critical",
        "category": "Financial Fraud",
    },
    {
        "re": r"\$?([\d,]+)\s*(?:per|\/|a)\s*(?:day|daily)",
        "flag": "Implausible daily salary claim",
        "severity": "critical",
        "category": "Salary Anomaly",
    },
    {
        "re": r"\$?([\d,]+)\s*(?:per|\/|a)\s*(?:week|wk)",
        "flag": "Implausible weekly salary claim",
        "severity": "high",
        "category": "Salary Anomaly",
    },
    {
        "re": r"(send|provide|submit).{0,30}(passport|national id|ssn|social security|bank.{0,10}(detail|account|number|info))",
        "flag": "Requests sensitive personal / financial data",
        "severity": "critical",
        "category": "Data Harvesting",
    },
    {
        "re": r"no experience (needed|required|necessary)|anyone can (do|apply)|no qualification(s)?",
        "flag": 'Suspicious "no experience needed" claim',
        "severity": "medium",
        "category": "Qualification Red Flag",
    },
    {
        "re": r"passive income|financial freedom|earn.{0,20}guaranteed|income.{0,10}guaranteed|payments? guaranteed|weekly payments? guaranteed|guaranteed weekly payments?|make \$\d+ (daily|per day)",
        "flag": "Guaranteed income / passive money claims",
        "severity": "high",
        "category": "Misleading Promise",
    },
    {
        "re": r"whatsapp( only| me| us)?|telegram( only| channel| me)?|contact.{0,25}(gmail|yahoo|hotmail|aol|outlook)\.(com|in)",
        "flag": "Contact via personal messaging apps only",
        "severity": "high",
        "category": "Contact Legitimacy",
    },
    {
        "re": r"western union|gift card(s)? (only|payment|required)|money order|wire transfer|bitcoin|crypto(currency)? (payment|only)",
        "flag": "Suspicious payment method requested",
        "severity": "critical",
        "category": "Financial Fraud",
    },
    {
        "re": r"work from home.{0,30}(easy|simple|no experience)|make money (online|at home).{0,20}easy|earn from (home|anywhere).{0,20}easy",
        "flag": "Vague 'easy money from home' promise",
        "severity": "medium",
        "category": "Work-From-Home Scam",
    },
    {
        "re": r"no interview required|without interview|direct joining|instant joining|selection guaranteed",
        "flag": "No interview or guaranteed selection",
        "severity": "high",
        "category": "Hiring Process Red Flag",
    },
    {
        "re": r"joining bonus|welcome bonus|signup bonus|signing bonus",
        "flag": "Bonus used as recruitment bait",
        "severity": "medium",
        "category": "Misleading Promise",
    },
    {
        "re": r"(?:mobile|laptop).{0,35}(?:simple|easy|typing|data entry)|(?:simple|easy).{0,35}(?:mobile|laptop)",
        "flag": "Low-skill mobile/laptop work pitch",
        "severity": "medium",
        "category": "Work-From-Home Scam",
    },
    {
        "re": r"(forward|transfer).{0,30}(fund|money|payment|amount).{0,20}(account|client|customer)",
        "flag": "Money mule / fund transfer instructions",
        "severity": "critical",
        "category": "Money Mule Fraud",
    },
    {
        "re": r"mystery shopper|secret shopper|brand ambassador.{0,20}paid",
        "flag": "Mystery shopper / secret shopper scam",
        "severity": "high",
        "category": "Work-From-Home Scam",
    },
]

# Salary sanity limits (USD)
SAL_LIMITS = {"day_max": 400, "week_max": 4000}

# Severity → score mapping
SEVERITY_SCORES = {"critical": 30, "high": 18, "medium": 9, "low": 4}
SEVERITY_BOOST  = {"critical": 18, "high": 10, "medium": 4, "low": 1}

# Personal email domains
PERSONAL_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "aol.com",
    "outlook.com", "protonmail.com", "ymail.com",
}
# Common infrastructure / CDN domains (often used by legit companies internally)
INFRA_DOMAINS = {
    "akamaized.net", "vscdn.net", "sharepointonline.com", "azureedge.net",
    "cloudfront.net", "fastly.net", "googlevideo.com", "gstatic.com",
    "googleusercontent.com", "visualstudio.com", "windows.net", 
    "digitaloceanspaces.com", "amazonaws.com", "azure.com", "msauth.net",
    "msecnd.net", "aspnetcdn.com", "microsoftonline.com", "office.com"
}

# ══════════════════════════════════════════════════════════════════
#  SALARY BENCHMARKS (Annual USD — sourced from BLS & Glassdoor)
# ══════════════════════════════════════════════════════════════════

SALARY_BENCHMARKS = {
    "data entry":           {"avg": 35000, "high": 45000},
    "data entry clerk":     {"avg": 34000, "high": 42000},
    "administrative":       {"avg": 40000, "high": 55000},
    "admin assistant":      {"avg": 38000, "high": 48000},
    "receptionist":         {"avg": 32000, "high": 40000},
    "customer service":     {"avg": 36000, "high": 48000},
    "cashier":              {"avg": 28000, "high": 35000},
    "retail":               {"avg": 30000, "high": 40000},
    "warehouse":            {"avg": 35000, "high": 45000},
    "driver":               {"avg": 42000, "high": 55000},
    "delivery driver":      {"avg": 38000, "high": 50000},
    "janitor":              {"avg": 30000, "high": 38000},
    "cleaner":              {"avg": 28000, "high": 36000},
    "security guard":       {"avg": 33000, "high": 42000},
    "food service":         {"avg": 28000, "high": 35000},
    "cook":                 {"avg": 30000, "high": 40000},
    "waiter":               {"avg": 25000, "high": 35000},
    "waitress":             {"avg": 25000, "high": 35000},
    "secretary":            {"avg": 38000, "high": 48000},
    "bookkeeper":           {"avg": 42000, "high": 52000},
    "accountant":           {"avg": 55000, "high": 80000},
    "marketing":            {"avg": 55000, "high": 85000},
    "social media":         {"avg": 50000, "high": 72000},
    "graphic designer":     {"avg": 50000, "high": 70000},
    "web developer":        {"avg": 72000, "high": 110000},
    "software engineer":    {"avg": 95000, "high": 160000},
    "software developer":   {"avg": 90000, "high": 150000},
    "developer":            {"avg": 82000, "high": 130000},
    "programmer":           {"avg": 78000, "high": 120000},
    "project manager":      {"avg": 82000, "high": 125000},
    "product manager":      {"avg": 95000, "high": 150000},
    "business analyst":     {"avg": 70000, "high": 100000},
    "data analyst":         {"avg": 62000, "high": 90000},
    "data scientist":       {"avg": 100000, "high": 160000},
    "machine learning":     {"avg": 115000, "high": 180000},
    "sales representative": {"avg": 50000, "high": 75000},
    "sales":                {"avg": 55000, "high": 85000},
    "teacher":              {"avg": 48000, "high": 65000},
    "tutor":                {"avg": 35000, "high": 50000},
    "nurse":                {"avg": 70000, "high": 95000},
    "medical assistant":    {"avg": 36000, "high": 45000},
    "virtual assistant":    {"avg": 35000, "high": 50000},
    "freelance":            {"avg": 45000, "high": 75000},
    "intern":               {"avg": 30000, "high": 50000},
    "internship":           {"avg": 30000, "high": 50000},
    "transcription":        {"avg": 32000, "high": 42000},
    "typist":               {"avg": 30000, "high": 38000},
    "content writer":       {"avg": 45000, "high": 65000},
    "writer":               {"avg": 48000, "high": 70000},
    "editor":               {"avg": 52000, "high": 72000},
    "hr":                   {"avg": 55000, "high": 80000},
    "human resources":      {"avg": 56000, "high": 82000},
    "recruiter":            {"avg": 52000, "high": 78000},
    "consultant":           {"avg": 75000, "high": 120000},
    "engineer":             {"avg": 80000, "high": 130000},
    "manager":              {"avg": 65000, "high": 100000},
}


# ══════════════════════════════════════════════════════════════════
#  SERVICE CLASS
# ══════════════════════════════════════════════════════════════════

class FakeJobService:
    def __init__(self):
        pass

    # ── URL scraper ───────────────────────────────────────────
    def fetch_url(self, url):
        """Fetch and extract text from a job posting URL."""
        try:
            _, html = fetch_public(url)
            soup = BeautifulSoup(html, "html.parser")

            # Prune noisy tags
            to_remove = ["script", "style", "nav", "footer", "header", "aside", "form", "button", "svg", "noscript", "iframe"]
            for tag in soup(to_remove):
                tag.decompose()

            # Smart text extraction
            lines = []
            for text in soup.stripped_strings:
                # Reject strings that look like JSON, long hex/encoded strings, or JS fragments
                if len(text) < 3: continue
                if re.search(r'[\{\}\[\]"\\;]{3,}|function\(|[a-zA-Z0-9+/]{30,}=', text):
                    continue
                if text not in lines: # Simple de-dupe
                    lines.append(text)

            clean_text = "\n".join(lines)[:15000]
            # Prune multiple newlines
            clean_text = re.sub(r'\n+', '\n', clean_text)
            
            return clean_text, self.extract_preview(clean_text, url=url)
        except Exception:
            return None, {}

    def extract_preview(self, text, url=None):
        """Extract job title, company, and salary from text."""
        out = {}
        lines = [l.strip() for l in text.split('\n') if l.strip()]

        # 1. Title Detection
        m = re.search(r'(?:job title|position|role)[:\s]+([^\n.]{5,60})', text, re.I)
        if m:
            out["title"] = m.group(1).strip()
        else:
            # Fallback: Treat the first line if it's short
            out["title"] = lines[0][:60] if lines else "Untitled Position"

        # 2. Company Detection (Improved)
        comp_match = None
        
        # Check URL domain first if available
        if url:
            ext = tldextract.extract(url)
            if ext.domain and ext.domain not in ["google", "linkedin", "indeed", "glassdoor", "naukri"]:
                comp_match = ext.domain.capitalize()

        if not comp_match:
            # Patterns for: "About Accenture", "Accenture is hiring", "At Accenture, we..."
            ident_patterns = [
                r'(?i)(?:about|company|employer|organization)[:\s]+([A-Z\d][\w\s&]{2,40})', 
                r'([A-Z][\w\s&]{2,30})\s+(?:is hiring|is a|is looking for)',      
                r'About\s+([A-Z][\w\s&]{2,30})(?:\n|\.|\s+is|$)',               
                r'at\s+([A-Z][\w\s&]{2,25})(?:\s+office|[\s,.]|$)',             
            ]
            
            for p in ident_patterns:
                m = re.search(p, text)
                if m:
                    name = m.group(1).strip()
                    # Filter out purely descriptive sentences masquerading as names
                    if len(name.split()) > 4: 
                        continue
                    if name.lower() not in ["the", "this", "our", "your", "leading", "we", "with"]:
                        comp_match = name
                        break
        
        out["company"] = comp_match

        # 3. Salary Detection
        m = re.search(r'\$[\d,]+[\s\-–]+\$?[\d,]+|\$[\d,]+\s*(?:per|\/|a)\s*(?:hour|year|month|week|day)', text, re.I)
        if not m:
            currency = r'(?:\$|₹|rs\.?|inr)'
            m = re.search(
                rf'{currency}\s*[\d,]+(?:\s*[-–—]\s*{currency}?\s*[\d,]+)?\s*(?:per|/|a)?\s*(?:hour|year|month|week|day|hr|yr|mo)?',
                text,
                re.I,
            )
        out["salary"] = m.group(0).strip() if m else None

        return out

    # ── Domain & URL extraction helpers ───────────────────────
    def _extract_domains(self, text):
        """Extract unique domains from URLs and email addresses in text."""
        domains = set()

        # Extract from URLs
        for m in re.finditer(r'https?://([^\s/\'"<>]+)', text, re.I):
            ext = tldextract.extract(m.group(1))
            if ext.domain and ext.suffix:
                domains.add(f"{ext.domain}.{ext.suffix}")

        # Extract from email addresses
        for m in re.finditer(r'[\w.\-+]+@([\w.\-]+\.[a-z]{2,})', text, re.I):
            dom = m.group(1).lower()
            if dom not in PERSONAL_DOMAINS:
                domains.add(dom)

        return list(domains)

    def _extract_urls(self, text):
        """Extract all HTTP/HTTPS URLs from text."""
        return list(set(re.findall(r'https?://[^\s\'"<>]+', text, re.I)))

    # ── Wait for client to join the SocketIO room ────────────
    def _wait_for_client(self, session_id, timeout=10):
        """Block until the client has joined the detection room (or timeout)."""
        from sockets.fake_job_socket import is_session_ready
        elapsed = 0
        interval = 0.25
        while elapsed < timeout:
            if is_session_ready(session_id):
                return True
            time.sleep(interval)
            elapsed += interval
        return False

    # ── Main analysis runner (eventlet green thread) ──────────
    def run_analysis(self, session_id, job_text, user_id, flask_app):
        """Run full 11-layer detection pipeline with live SocketIO streaming."""
        flags = []
        dims  = {k: 0 for k in WEIGHTS}

        def emit(event, data):
            socketio.emit(event, data, room=session_id)

        def stage(sid, msg, detail=None):
            emit("detection_stage", {"stage": sid, "message": msg, "detail": detail})

        def add_flag(f):
            flags.append(f)
            emit("detection_flag", f)
            time.sleep(0.15)

        # Use Flask app context for database access and config
        with flask_app.app_context():
            try:
                # Wait for client to join the SocketIO room
                if not self._wait_for_client(session_id, timeout=10):
                    emit("detection_error", {"message": "Client did not connect in time. Please try again."})
                    return

                # Small buffer after client joins
                time.sleep(0.3)

                # ── Layer 1: Parsing ──────────────────────────────
                stage("parsing", "Parsing job content", f"Scanning {len(job_text)} characters...")
                time.sleep(0.5)
                preview = self.extract_preview(job_text)
                emit("detection_info", {
                    "msg": f"Fields → title: {preview.get('title', '?')} | "
                           f"company: {preview.get('company', '?')} | "
                           f"salary: {preview.get('salary', 'not found')}"
                })

                # ── Layer 2: NLP ──────────────────────────────────
                stage("nlp", "NLP red-flag analysis", f"Checking {len(PATTERNS)} pattern categories...")
                time.sleep(0.4)
                nlp_flags = self._nlp_scan(job_text)
                for f in nlp_flags:
                    add_flag(f)

                dims["language"] = min(100, sum(SEVERITY_SCORES.get(f["severity"], 0) for f in nlp_flags))
                dims["urgency"]  = 82 if any(f["category"] == "Psychological Pressure" for f in nlp_flags) else 5
                dims["data"]     = 88 if any(f["category"] == "Data Harvesting" for f in nlp_flags) else 4
                if any(f["category"] == "Contact Legitimacy" for f in nlp_flags):
                    dims["contact"] = max(dims["contact"], 80)
                if any(f["category"] == "Hiring Process Red Flag" for f in nlp_flags):
                    dims["requirements"] = max(dims["requirements"], 74)

                # ── Layer 3: WHOIS Domain Age ─────────────────────
                extracted_domains = self._extract_domains(job_text)
                stage("whois", "WHOIS domain age verification",
                      f"Checking {len(extracted_domains)} domain(s)..." if extracted_domains else "No domains found in posting")
                time.sleep(0.4)
                for f in self._check_whois(extracted_domains):
                    add_flag(f)
                    dims["domain_age"] = max(dims["domain_age"],
                        {"critical": 95, "high": 72, "medium": 45}.get(f["severity"], 0))

                if not extracted_domains:
                    emit("detection_info", {"msg": "WHOIS: No domains found to verify"})

                # ── Layer 4: Company API Verification ─────────────
                company_name = preview.get("company")
                stage("company_api", "Live company footprint check",
                      f"Searching: {company_name}" if company_name else "No company name to verify")
                time.sleep(0.5)
                for f in self._check_company_api(company_name, extracted_domains, job_text):
                    add_flag(f)
                    dims["company"] = max(dims["company"],
                        {"critical": 90, "high": 72, "medium": 50}.get(f["severity"], 0))

                # ── Layer 5: Company Name ─────────────────────────
                stage("company", "Company name verification", f"Checking: {company_name or 'Unknown'}")
                time.sleep(0.55)
                for f in self._check_company(company_name, job_text):
                    add_flag(f)
                    dims["company"] = max(dims["company"],
                        {"high": 72, "medium": 45, "low": 20}.get(f["severity"], 0))

                # ── Layer 6: Salary Benchmarking ──────────────────
                job_title = preview.get("title", "")
                stage("salary_bench", "Dynamic salary benchmarking",
                      f"Comparing '{job_title}' against market data...")
                time.sleep(0.45)
                for f in self._check_salary_benchmark(job_title, job_text):
                    add_flag(f)
                    dims["salary_bench"] = max(dims["salary_bench"],
                        {"critical": 92, "high": 70, "medium": 40}.get(f["severity"], 0))

                # ── Layer 7: Salary Static ────────────────────────
                stage("salary", "Salary anomaly detection", f"Analysing: {preview.get('salary', 'N/A')}")
                time.sleep(0.45)
                for f in self._check_salary(job_text):
                    add_flag(f)
                    dims["salary"] = max(dims["salary"], 90)

                # ── Layer 8: Contact ──────────────────────────────
                stage("contact", "Contact legitimacy scan", "Checking emails, phones, messaging channels...")
                time.sleep(0.5)
                for f in self._check_contact(job_text):
                    add_flag(f)
                    dims["contact"] = max(dims["contact"], 75)

                # ── Layer 9: Phishing Link Detection ──────────────
                extracted_urls = self._extract_urls(job_text)
                stage("phishing", "Phishing & malware link scan",
                      f"Scanning {len(extracted_urls)} URL(s)..." if extracted_urls else "No URLs found in posting")
                time.sleep(0.4)
                for f in self._check_phishing_links(extracted_urls, flask_app):
                    add_flag(f)
                    dims["phishing"] = max(dims["phishing"],
                        {"critical": 95, "high": 75, "medium": 45}.get(f["severity"], 0))

                if not extracted_urls:
                    emit("detection_info", {"msg": "Phishing: No URLs found to scan"})

                # ── Layer 10: LLM Analysis ────────────────────────
                stage("pattern", "LLM scam pattern classifier (Claude AI)", "Sending for semantic analysis...")
                time.sleep(0.3)
                llm = self._llm_analysis(job_text)

                for f in llm.get("flags", []):
                    if not any(x["flag"] == f["flag"] for x in flags):
                        add_flag(f)

                for k, v in llm.get("dims", {}).items():
                    if k in dims:
                        dims[k] = max(dims[k], v)

                # Requirements heuristic
                dims["requirements"] = max(
                    dims["requirements"],
                    5 if re.search(r'requirements?|qualifications?|experience|skills?', job_text, re.I)
                    else 55
                )

                # ── Layer 11: Scoring ─────────────────────────────
                stage("scoring", "Computing final weighted risk score", "Aggregating 11 detection dimensions...")
                time.sleep(0.3)
                score = self._compute_score(dims, flags)
                risk_level = "HIGH" if score >= 70 else "MEDIUM" if score >= 35 else "LOW"

                final = {
                    "risk_score":  score,
                    "risk_level":  risk_level,
                    "red_flags":   flags,
                    "dimensions":  dims,
                    "ai_summary":  llm.get("summary", self._infer_summary(flags, score)),
                    "safety_tips": llm.get("tips", self._safety_tips(flags)),
                }

                self._save(session_id, score, flags, final)
                emit("detection_complete", final)

                # Clean up session from ready registry
                from sockets.fake_job_socket import mark_session_complete
                mark_session_complete(session_id)

            except Exception as e:
                print(f"[FakeJobService] Analysis error for {session_id}: {e}")
                emit("detection_error", {"message": f"Analysis failed: {str(e)}"})

                # Clean up session from ready registry
                try:
                    from sockets.fake_job_socket import mark_session_complete
                    mark_session_complete(session_id)
                except Exception:
                    pass

    # ── NLP pattern scan ──────────────────────────────────────
    def _nlp_scan(self, text):
        out, seen = [], set()
        text_lower = text.lower()

        for p in PATTERNS:
            if p["flag"] in seen:
                continue
            m = re.search(p["re"], text_lower)
            if m:
                seen.add(p["flag"])
                start = max(0, m.start() - 40)
                end   = min(len(text), m.end() + 40)
                out.append({
                    "flag":     p["flag"],
                    "severity": p["severity"],
                    "category": p["category"],
                    "evidence": "..." + text[start:end].replace('\n', ' ').strip() + "...",
                })
        return out

    # ═════════════════════════════════════════════════════════════
    #  WHOIS Domain Age Verification
    # ═════════════════════════════════════════════════════════════
    def _check_whois(self, domains):
        """Check domain registration age. Domains < 90 days old are flagged."""
        if not WHOIS_AVAILABLE or not domains:
            return []

        out = []
        for domain in domains[:5]:  # Limit to 5 domains max
            try:
                w = python_whois.whois(domain)
                creation = w.creation_date

                if isinstance(creation, list):
                    creation = creation[0]

                if not creation:
                    out.append({
                        "flag": f"Domain WHOIS data unavailable: {domain}",
                        "severity": "medium",
                        "category": "Domain Verification",
                        "evidence": f"Could not retrieve registration info for {domain}",
                    })
                    continue

                if creation.tzinfo is None:
                    creation = creation.replace(tzinfo=timezone.utc)

                age_days = (datetime.now(timezone.utc) - creation).days

                if age_days < 30:
                    out.append({
                        "flag": f"Domain registered only {age_days} days ago: {domain}",
                        "severity": "critical",
                        "category": "Domain Verification",
                        "evidence": f"Domain '{domain}' was created on {creation.strftime('%Y-%m-%d')} "
                                    f"({age_days} days ago). Extremely suspicious for a legitimate employer.",
                    })
                elif age_days < 90:
                    out.append({
                        "flag": f"Domain registered {age_days} days ago: {domain}",
                        "severity": "high",
                        "category": "Domain Verification",
                        "evidence": f"Domain '{domain}' was created on {creation.strftime('%Y-%m-%d')} "
                                    f"({age_days} days ago). Scammers frequently use newly registered domains.",
                    })
                elif age_days < 180:
                    out.append({
                        "flag": f"Relatively new domain ({age_days} days): {domain}",
                        "severity": "medium",
                        "category": "Domain Verification",
                        "evidence": f"Domain '{domain}' is less than 6 months old (created {creation.strftime('%Y-%m-%d')}). "
                                    f"Warrants additional verification.",
                    })

            except Exception:
                # WHOIS lookup failed — silently continue
                continue

        return out

    # ═════════════════════════════════════════════════════════════
    #  Live Company Footprint Verification
    # ═════════════════════════════════════════════════════════════
    def _check_company_api(self, company_name, domains, text):
        """Verify company legitimacy using web presence and DNS checks."""
        if not company_name:
            return []

        out = []
        import dns.resolver

        # 1. Check if email domains have valid mail routing (MX) or A records
        email_domains = set()
        for m in re.finditer(r'[\w.\-+]+@([\w.\-]+\.[a-z]{2,})', text, re.I):
            email_domains.add(m.group(1).lower())

        non_personal = email_domains - PERSONAL_DOMAINS
        all_domains_to_check = set(domains) | non_personal

        for domain in list(all_domains_to_check)[:5]:
            if domain in PERSONAL_DOMAINS or domain in INFRA_DOMAINS:
                continue
            
            try:
                # Check for MX records (crucial for actual corporate emails)
                dns.resolver.resolve(domain, 'MX', lifetime=4)
            except Exception:
                # Fallback to A record if MX is totally missing
                try:
                    dns.resolver.resolve(domain, 'A', lifetime=4)
                except Exception:
                    out.append({
                        "flag": f"Invalid or dead routing for domain: {domain}",
                        "severity": "high",
                        "category": "Company Verification",
                        "evidence": f"The domain '{domain}' has no valid DNS or Mail records. "
                                    f"A legitimate company offering jobs must have a resolvable web or email server.",
                    })

        # 2. Check company website accessibility
        if domains:
            for domain in domains[:5]:
                if domain in PERSONAL_DOMAINS or domain in INFRA_DOMAINS:
                    continue
                try:
                    status, _ = fetch_public(f"https://{domain}", method="HEAD", timeout=6)
                    if status >= 400:
                        out.append({
                            "flag": f"Company website returns error ({status}): {domain}",
                            "severity": "medium",
                            "category": "Company Verification",
                            "evidence": f"The website {domain} returned HTTP {status}. "
                                        f"Legitimate companies maintain functional websites.",
                        })
                except requests.exceptions.SSLError:
                    out.append({
                        "flag": f"Invalid SSL certificate: {domain}",
                        "severity": "high",
                        "category": "Company Verification",
                        "evidence": f"The domain {domain} has an invalid or expired SSL certificate. "
                                    f"This is common with hastily set up scam websites.",
                    })
                except requests.exceptions.ConnectionError:
                    out.append({
                        "flag": f"Company website unreachable: {domain}",
                        "severity": "medium",
                        "category": "Company Verification",
                        "evidence": f"Could not connect to {domain}. The domain may be fake or abandoned.",
                    })
                except Exception:
                    pass

        return out

    # ── Company name checks ───────────────────────────────────
    def _check_company(self, company, text):
        if not company:
            return [{
                "flag": "No company name mentioned",
                "severity": "medium",
                "category": "Company Verification",
                "evidence": "Job posting does not include a company name",
            }]

        vague_names = r'^(a company|our company|leading company|top company|reputed company|confidential|undisclosed)$'
        if re.match(vague_names, company.strip(), re.I):
            return [{
                "flag": "Vague or anonymous company name",
                "severity": "high",
                "category": "Company Verification",
                "evidence": f'Listed as: "{company}"',
            }]

        return []

    # ═════════════════════════════════════════════════════════════
    #  Dynamic Salary Benchmarking
    # ═════════════════════════════════════════════════════════════
    def _check_salary_benchmark(self, job_title, text):
        """Compare offered salary against industry benchmarks for the role."""
        if not job_title:
            return []

        out = []
        title_lower = job_title.lower().strip()

        # Find the best matching benchmark
        benchmark = None
        matched_key = None
        for key, data in SALARY_BENCHMARKS.items():
            if key in title_lower:
                benchmark = data
                matched_key = key
                break

        if not benchmark:
            # Try partial word match
            for key, data in SALARY_BENCHMARKS.items():
                title_words = set(title_lower.split())
                key_words = set(key.split())
                if title_words & key_words:
                    benchmark = data
                    matched_key = key
                    break

        if not benchmark:
            return []

        avg_annual = benchmark["avg"]

        # Extract annual salary from text
        offered = None
        period = None

        # Try yearly
        m = re.search(r'\$\s*([\d,]+)\s*(?:per|\/|a)\s*(?:year|yr|annum|annually)', text, re.I)
        if m:
            offered = int(m.group(1).replace(",", ""))
            period = "year"

        # Try monthly
        if not offered:
            m = re.search(r'\$\s*([\d,]+)\s*(?:per|\/|a)\s*(?:month|mo)', text, re.I)
            if m:
                offered = int(m.group(1).replace(",", "")) * 12
                period = "month"

        # Try weekly
        if not offered:
            m = re.search(r'\$\s*([\d,]+)\s*(?:per|\/|a)\s*(?:week|wk)', text, re.I)
            if m:
                offered = int(m.group(1).replace(",", "")) * 52
                period = "week"

        # Try daily
        if not offered:
            m = re.search(r'\$\s*([\d,]+)\s*(?:per|\/|a)\s*(?:day|daily)', text, re.I)
            if m:
                offered = int(m.group(1).replace(",", "")) * 260
                period = "day"

        # Try hourly
        if not offered:
            m = re.search(r'\$\s*([\d,]+)\s*(?:per|\/|a)\s*(?:hour|hr)', text, re.I)
            if m:
                offered = int(m.group(1).replace(",", "")) * 2080
                period = "hour"

        if not offered or offered < 1000:
            return []

        ratio = offered / avg_annual

        if ratio >= 3.0:
            out.append({
                "flag": f"Salary {ratio:.0f}x above market average for '{matched_key}'",
                "severity": "critical",
                "category": "Salary Benchmark",
                "evidence": f"Offered ≈${offered:,}/yr vs national average ${avg_annual:,}/yr "
                            f"for '{matched_key}'. This is {ratio:.0f}x the market rate — "
                            f"a classic 'too good to be true' scam indicator.",
            })
        elif ratio >= 2.0:
            out.append({
                "flag": f"Salary {ratio:.1f}x above market average for '{matched_key}'",
                "severity": "high",
                "category": "Salary Benchmark",
                "evidence": f"Offered ≈${offered:,}/yr vs national average ${avg_annual:,}/yr "
                            f"for '{matched_key}'. Significantly above market rate.",
            })
        elif ratio >= 1.5:
            out.append({
                "flag": f"Salary notably above average for '{matched_key}'",
                "severity": "medium",
                "category": "Salary Benchmark",
                "evidence": f"Offered ≈${offered:,}/yr vs national average ${avg_annual:,}/yr "
                            f"for '{matched_key}' ({ratio:.1f}x market rate).",
            })

        return out

    # ── Salary static checks ──────────────────────────────────
    def _check_salary(self, text):
        out = []
        low_skill_role = re.search(r'\b(data entry|typing|work from home|fresher|10th pass|no experience)\b', text, re.I)
        low_effort_hours = re.search(r'\b(?:only\s*)?\d+\s*[-–—]\s*\d+\s*hours?\s+per\s+day\b', text, re.I)

        rupee_monthly = re.search(
            r'(?:₹|rs\.?|inr)\s*([\d,]+)\s*(?:[-–—]\s*(?:₹|rs\.?|inr)?\s*([\d,]+))?\s*(?:per|/|a)?\s*(?:month|monthly|pm|per month)?',
            text,
            re.I,
        )
        if rupee_monthly:
            low = int(rupee_monthly.group(1).replace(",", ""))
            high = int((rupee_monthly.group(2) or rupee_monthly.group(1)).replace(",", ""))
            amount = max(low, high)
            if amount >= 50000 and low_skill_role:
                out.append({
                    "flag": f"Unusually high monthly pay for low-skill work: ₹{amount:,}",
                    "severity": "high",
                    "category": "Salary Anomaly",
                    "evidence": rupee_monthly.group(0),
                })
            elif amount >= 30000 and low_skill_role and low_effort_hours:
                out.append({
                    "flag": f"Too-good-to-be-true part-time pay: ₹{amount:,}/month",
                    "severity": "high",
                    "category": "Salary Anomaly",
                    "evidence": rupee_monthly.group(0),
                })

        m = re.search(r'\$?([\d,]+)\s*(?:per|\/|a)\s*(?:day|daily)', text, re.I)
        if m and int(m.group(1).replace(",", "")) > SAL_LIMITS["day_max"]:
            amount = int(m.group(1).replace(',', ''))
            out.append({
                "flag": f"Implausible daily salary: ${amount:,}",
                "severity": "critical",
                "category": "Salary Anomaly",
                "evidence": m.group(0),
            })

        m = re.search(r'\$?([\d,]+)\s*(?:per|\/|a)\s*(?:week|wk)', text, re.I)
        if m and int(m.group(1).replace(",", "")) > SAL_LIMITS["week_max"]:
            amount = int(m.group(1).replace(',', ''))
            out.append({
                "flag": f"Implausible weekly salary: ${amount:,}",
                "severity": "critical",
                "category": "Salary Anomaly",
                "evidence": m.group(0),
            })

        return out

    # ── Contact checks ────────────────────────────────────────
    def _check_contact(self, text):
        out = []
        m = re.search(r'(?:contact\s+)?(?:hr\s+)?directly\s+on\s+whatsapp|whatsapp|telegram', text, re.I)
        if m:
            out.append({
                "flag": "Recruiter directs candidates to messaging app",
                "severity": "high",
                "category": "Contact Legitimacy",
                "evidence": m.group(0),
            })

        m = re.search(r'(?:contact|call|message)\s+(?:hr|recruiter)?\s*(?:directly\s*)?(?:on\s*)?(?:\+?\d[\d\sXx-]{8,})', text, re.I)
        if m:
            out.append({
                "flag": "Direct phone contact instead of official application channel",
                "severity": "medium",
                "category": "Contact Legitimacy",
                "evidence": m.group(0),
            })

        for m in re.finditer(r'[\w.\-+]+@([\w.\-]+\.[a-z]{2,})', text, re.I):
            if m.group(1).lower() in PERSONAL_DOMAINS:
                out.append({
                    "flag": f"Personal email used for recruitment (@{m.group(1)})",
                    "severity": "high",
                    "category": "Contact Legitimacy",
                    "evidence": m.group(0),
                })
                break
        return out

    # ═════════════════════════════════════════════════════════════
    #  Phishing Link & Malware Detection
    # ═════════════════════════════════════════════════════════════
    def _check_phishing_links(self, urls, flask_app=None):
        """Scan URLs against Google Safe Browsing API and heuristic checks."""
        if not urls:
            return []

        out = []

        # ── Heuristic checks (always available) ──────────────
        for url in urls[:10]:  # Limit to 10 URLs
            parsed = urlparse(url)
            hostname = parsed.hostname or ""

            # Check for IP-address URLs (common phishing tactic)
            if re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', hostname):
                out.append({
                    "flag": f"URL uses raw IP address instead of domain",
                    "severity": "high",
                    "category": "Phishing Detection",
                    "evidence": f"URL: {url[:100]}... — Legitimate job sites use domain names, "
                                f"not IP addresses. This is a common phishing technique.",
                })

            # Check for suspicious TLDs
            ext = tldextract.extract(url)
            suspicious_tlds = {"tk", "ml", "ga", "cf", "gq", "xyz", "top", "club",
                               "work", "click", "link", "buzz", "surf", "icu"}
            if ext.suffix in suspicious_tlds:
                out.append({
                    "flag": f"Suspicious domain TLD (.{ext.suffix}): {ext.domain}.{ext.suffix}",
                    "severity": "high",
                    "category": "Phishing Detection",
                    "evidence": f"The domain uses .{ext.suffix} — a TLD frequently associated with "
                                f"phishing and spam operations.",
                })

            # Check for URL obfuscation (excessive subdomains, encoded chars)
            if hostname.count('.') > 3:
                out.append({
                    "flag": f"Suspicious URL with excessive subdomains",
                    "severity": "medium",
                    "category": "Phishing Detection",
                    "evidence": f"URL: {url[:100]}... — Excessive subdomains are often used "
                                f"to disguise the real destination domain.",
                })

            # Check for URL shorteners (exact domain match to avoid 'ft.co' in microsoft matches)
            shorteners = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly",
                          "is.gd", "buff.ly", "rb.gy", "cutt.ly", "shorturl.at"}
            domain_key = f"{ext.domain}.{ext.suffix}"
            if domain_key in shorteners:
                out.append({
                    "flag": f"URL shortener used to hide destination: {domain_key}",
                    "severity": "medium",
                    "category": "Phishing Detection",
                    "evidence": f"URL: {url[:100]}... — Shortened URLs hide the real destination. "
                                f"Legitimate job postings use direct links to company sites.",
                })

        # ── Google Safe Browsing API check ────────────────────
        api_key = ""
        if flask_app:
            api_key = flask_app.config.get("GOOGLE_SAFE_BROWSING_KEY", "")

        if api_key and urls:
            try:
                payload = {
                    "client": {"clientId": "hireiq", "clientVersion": "3.0"},
                    "threatInfo": {
                        "threatTypes": [
                            "MALWARE", "SOCIAL_ENGINEERING",
                            "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"
                        ],
                        "platformTypes": ["ANY_PLATFORM"],
                        "threatEntryTypes": ["URL"],
                        "threatEntries": [{"url": u} for u in urls[:10]],
                    }
                }

                resp = requests.post(
                    f"https://safebrowsing.googleapis.com/v4/threatMatches:find?key={api_key}",
                    json=payload, timeout=10
                )

                if resp.status_code == 200:
                    data = resp.json()
                    matches = data.get("matches", [])
                    for match in matches:
                        threat_type = match.get("threatType", "UNKNOWN")
                        threat_url = match.get("threat", {}).get("url", "unknown")

                        threat_labels = {
                            "MALWARE": "Known malware distribution site",
                            "SOCIAL_ENGINEERING": "Known phishing / social engineering site",
                            "UNWANTED_SOFTWARE": "Known unwanted software source",
                            "POTENTIALLY_HARMFUL_APPLICATION": "Potentially harmful application",
                        }

                        out.append({
                            "flag": f"⚠️ {threat_labels.get(threat_type, 'Malicious URL')}: {threat_url[:60]}",
                            "severity": "critical",
                            "category": "Phishing Detection",
                            "evidence": f"Google Safe Browsing flagged this URL as '{threat_type}'. "
                                        f"Do NOT click this link. URL: {threat_url[:100]}",
                        })
            except Exception:
                pass  # API call failed — rely on heuristic results

        return out

    # ── LLM analysis (Claude) ─────────────────────────────────
    def _llm_analysis(self, text):
        taxonomy_str = chr(10).join(f"{i+1}. {t}" for i, t in enumerate(SCAM_TAXONOMY))
        prompt = f"""You are an expert fraud analyst. Analyse this job posting for recruitment scam indicators.

Scam taxonomy:
{taxonomy_str}

Job posting:
---
{text[:5500]}
---

Return ONLY valid JSON (no markdown):
{{
  "summary": "<2-3 sentence assessment>",
  "dims": {{"language":0-100,"salary":0-100,"company":0-100,"contact":0-100,"requirements":0-100,"urgency":0-100,"data":0-100}},
  "flags": [{{"flag":"<title>","severity":"critical|high|medium|low","category":"<type>","evidence":"<snippet>"}}],
  "tips": ["<safety tip>"]
}}
Scoring: 0=clean, 100=definite fraud."""

        try:
            # Use Gemini instead of Anthropic
            # The prompt already specifies "Return ONLY valid JSON"
            raw_result = gemini_service.analyze_answer(prompt)
            
            # gemini_service.analyze_answer returns a dict already
            if isinstance(raw_result, dict):
                d = raw_result
            else:
                # Fallback if it returns a string (though it shouldn't with my recent changes)
                d = json.loads(str(raw_result))

            return {
                "flags":   d.get("flags", []),
                "dims":    d.get("dims", {}),
                "summary": d.get("summary", ""),
                "tips":    d.get("tips", []),
            }
        except Exception as e:
            print(f"[FakeJobService] Gemini analysis failed: {e}")
            return {"flags": [], "dims": {}, "summary": "", "tips": []}

    # ── Score calculation ─────────────────────────────────────
    def _compute_score(self, dims, flags):
        base  = sum(dims.get(k, 0) * w for k, w in WEIGHTS.items())
        boost = sum(SEVERITY_BOOST.get(f["severity"], 0) for f in flags)
        score = base + boost

        severities = [f.get("severity") for f in flags]
        categories = {f.get("category") for f in flags}
        flag_text = " ".join(f.get("flag", "") for f in flags).lower()
        critical_count = severities.count("critical")
        high_count = severities.count("high")

        has_fee = "upfront payment" in flag_text or "fee required" in flag_text or "financial fraud" in categories
        has_contact_app = "Contact Legitimacy" in categories
        has_no_interview = "Hiring Process Red Flag" in categories
        has_salary_bait = "Salary Anomaly" in categories or "Salary Benchmark" in categories
        has_wfh_easy = "Work-From-Home Scam" in categories

        if critical_count >= 1 and high_count >= 2:
            score = max(score, 75)
        if critical_count >= 1 and len(flags) >= 4:
            score = max(score, 70)
        if has_fee:
            score = max(score, 65)
        if has_fee and (has_contact_app or has_no_interview):
            score = max(score, 82)
        if has_fee and has_contact_app and has_no_interview:
            score = max(score, 88)
        if has_salary_bait and has_wfh_easy and has_contact_app:
            score = max(score, 72)

        return min(100, int(score))

    # ── Fallback summary ──────────────────────────────────────
    def _infer_summary(self, flags, score):
        n    = len(flags)
        crit = sum(1 for f in flags if f["severity"] == "critical")

        if score >= 70:
            return (f"This job posting exhibits {n} red flag(s) including {crit} critical "
                    f"indicator(s) consistent with recruitment fraud. Strong scam hallmarks are present.")
        if score >= 35:
            return ("Suspicious elements detected. While not definitively fraudulent, some patterns "
                    "deviate from legitimate hiring practices. Thorough research is recommended.")
        return ("No significant fraud indicators detected. This posting appears to be a genuine "
                "job listing. Standard precautions still apply.")

    # ── Safety tips ───────────────────────────────────────────
    def _safety_tips(self, flags):
        tips = []
        cats = {f["category"] for f in flags}

        if any(f["severity"] in {"critical", "high"} for f in flags):
            tips.append("Do NOT apply or share personal information until you independently verify this employer.")
        if "Financial Fraud" in cats:
            tips.append("Legitimate employers NEVER charge application or training fees.")
        if "Contact Legitimacy" in cats:
            tips.append("Professional companies use corporate email addresses, not Gmail or WhatsApp.")
        if "Data Harvesting" in cats:
            tips.append("Never send passport, SSN, or bank details before signing an official contract.")
        if "Domain Verification" in cats:
            tips.append("Check domain registration dates at who.is — scam sites are usually registered very recently.")
        if "Phishing Detection" in cats:
            tips.append("Do NOT click any links in this posting. Hover over links to verify they go to legitimate domains.")
        if "Salary Benchmark" in cats:
            tips.append("If the salary seems too good to be true, it probably is. Verify on Glassdoor or PayScale.")

        tips.append("Search the company on LinkedIn, Glassdoor, and their official website to confirm legitimacy.")
        return tips[:6]

    # ── Save results to DB ────────────────────────────────────
    def _save(self, session_id, score, flags, result):
        try:
            rec = ScanHistory.query.filter_by(session_id=session_id).first()
            if rec:
                rec.risk_score  = score
                rec.flags_count = len(flags)
                rec.result_json = json.dumps(result)
                rec.status      = "complete"
                db.session.commit()
        except Exception as e:
            print(f"[FakeJobService] Save failed for {session_id}: {e}")
            try:
                db.session.rollback()
            except Exception:
                pass
