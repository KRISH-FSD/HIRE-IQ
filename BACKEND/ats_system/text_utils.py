import re
import spacy

# Load spaCy model (small English model)
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    nlp = None

# ============================================================
# BASIC TEXT CLEANING (backward compatible)
# ============================================================

def clean_text(text):
    """Basic text cleaning — lowercase + remove special chars."""
    if not text:
        return ""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s\.\+\#\-\/]", " ", text)  # Keep tech chars like C++, C#, .NET, CI/CD
    text = re.sub(r"\s+", " ", text)
    return text.strip()


# ============================================================
# ADVANCED NLP CLEANING (spaCy powered)
# ============================================================

def clean_text_nlp(text):
    """
    NLP-powered cleaning using spaCy:
    - Lowercase
    - Lemmatization (developing → develop)
    - Stopword removal
    - Keep meaningful tokens
    """
    if not text:
        return ""

    text = text.lower()

    if nlp is None:
        return clean_text(text)

    doc = nlp(text)

    tokens = []
    for token in doc:
        # Skip stopwords, punctuation, spaces
        if token.is_stop or token.is_punct or token.is_space:
            continue
        # Use lemma for better matching
        lemma = token.lemma_.strip()
        if len(lemma) > 1:
            tokens.append(lemma)

    return " ".join(tokens)


# ============================================================
# EXTRACT KEY PHRASES (noun chunks from spaCy)
# ============================================================

def extract_key_phrases(text):
    """Extract noun phrases as key concepts from text."""
    if not text or nlp is None:
        return []

    doc = nlp(text.lower())
    phrases = []
    for chunk in doc.noun_chunks:
        phrase = chunk.text.strip()
        if len(phrase) > 2 and not all(t.is_stop for t in chunk):
            phrases.append(phrase)

    return list(set(phrases))


# ============================================================
# NORMALIZE SKILL NAME
# ============================================================

def normalize_skill(skill):
    """Normalize skill names for consistent matching."""
    aliases = {
        "reactjs": "react",
        "react.js": "react",
        "vuejs": "vue",
        "vue.js": "vue",
        "expressjs": "express",
        "express.js": "express",
        "nextjs": "next.js",
        "nodejs": "node.js",
        "node": "node.js",
        "golang": "go",
        "k8s": "kubernetes",
        "postgres": "postgresql",
        "mongo": "mongodb",
        "tf": "tensorflow",
        "sklearn": "scikit-learn",
        "gcloud": "gcp",
        "google cloud": "gcp",
        "amazon web services": "aws",
        "microsoft azure": "azure",
        "ci cd": "ci/cd",
        "cicd": "ci/cd",
        "dotnet": ".net",
        "asp.net": ".net",
    }
    skill = skill.lower().strip()
    return aliases.get(skill, skill)
