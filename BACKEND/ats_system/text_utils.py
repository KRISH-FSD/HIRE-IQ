# ats_system/text_utils.py — Text cleaning & normalization

import re
import spacy
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

# Load spaCy model
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    nlp = None


# ══════════════════════════════════════════════════════════════════
#  TEXT CLEANING
# ══════════════════════════════════════════════════════════════════

def clean_text(text):
    """Basic cleaning — lowercase + remove non-tech special chars."""
    if not text:
        return ""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s\.+#\-/]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def clean_text_nlp(text):
    """NLP cleaning with spaCy — lemmatization + stopword removal."""
    if not text:
        return ""
    text = text.lower()
    if nlp is None:
        return clean_text(text)

    doc = nlp(text)
    tokens = [
        token.lemma_.strip()
        for token in doc
        if not token.is_stop and not token.is_punct and not token.is_space
        and len(token.lemma_.strip()) > 1
    ]
    return " ".join(tokens)


# ══════════════════════════════════════════════════════════════════
#  KEY PHRASE EXTRACTION
# ══════════════════════════════════════════════════════════════════

def extract_key_phrases(text):
    """Extract noun phrases from text using spaCy."""
    if not text or nlp is None:
        return []

    doc = nlp(text.lower())
    phrases = [
        chunk.text.strip()
        for chunk in doc.noun_chunks
        if len(chunk.text.strip()) > 2 and not all(t.is_stop for t in chunk)
    ]
    return list(set(phrases))


# ══════════════════════════════════════════════════════════════════
#  SKILL NORMALIZATION
# ══════════════════════════════════════════════════════════════════

SKILL_ALIASES = {
    "reactjs":              "react",
    "react.js":             "react",
    "vuejs":                "vue",
    "vue.js":               "vue",
    "expressjs":            "express",
    "express.js":           "express",
    "nextjs":               "next.js",
    "nodejs":               "node.js",
    "node":                 "node.js",
    "golang":               "go",
    "k8s":                  "kubernetes",
    "postgres":             "postgresql",
    "mongo":                "mongodb",
    "tf":                   "tensorflow",
    "sklearn":              "scikit-learn",
    "gcloud":               "gcp",
    "google cloud":         "gcp",
    "amazon web services":  "aws",
    "microsoft azure":      "azure",
    "ci cd":                "ci/cd",
    "cicd":                 "ci/cd",
    "dotnet":               ".net",
    "asp.net":              ".net",
    "js":                   "javascript",
    "ts":                   "typescript",
    "py":                   "python",
    "c plus plus":          "c++",
    "cpp":                  "c++",
    "c sharp":              "c#",
}


def get_semantic_similarity(text1, text2):
    """Calculate semantic similarity between two texts using TF-IDF for instant performance."""
    if not text1 or not text2:
        return 0.0
    
    try:
        vectorizer = TfidfVectorizer(stop_words='english')
        vectors = vectorizer.fit_transform([text1, text2])
        similarity = cosine_similarity(vectors[0:1], vectors[1:2])[0][0]
        return round(similarity * 100, 2)
    except Exception as e:
        print(f"Error computing TF-IDF similarity: {e}")
        return 0.0



def normalize_skill(skill):
    """Normalize skill names for consistent matching."""
    return SKILL_ALIASES.get(skill.lower().strip(), skill.lower().strip())
