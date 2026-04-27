import json
import os
import re
from collections import defaultdict


BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANSWER_DATASET_PATH = os.path.join(BASE_DIR, "DATA", "domain_question_bank_with_answers.json")
QUESTION_BANK_PATH = os.path.join(BASE_DIR, "DATA", "question_bank.json")


ROLE_TOPIC_HINTS = {
    "software engineer": ["Data Structures", "Algorithms", "System Design", "Concurrency", "Backend Fundamentals"],
    "frontend developer": ["HTML/CSS", "JavaScript", "React", "Performance", "Browser Internals"],
    "backend developer": ["APIs", "Databases", "System Design", "Distributed Systems", "Caching"],
    "full stack developer": ["Web Fundamentals", "Architecture", "Authentication", "System Design", "Integration"],
    "mobile developer": ["Mobile Fundamentals", "Android/iOS", "Performance", "Offline Sync", "UI"],
    "devops engineer": ["CI/CD", "Containers", "Kubernetes", "Infrastructure", "Observability"],
    "data scientist": ["Statistics", "Machine Learning", "Feature Engineering", "Evaluation", "Experimentation"],
    "machine learning engineer": ["ML Basics", "Deep Learning", "MLOps", "Feature Stores", "Model Serving"],
    "cloud architect": ["Cloud Fundamentals", "Architecture", "Cost Optimization", "Availability", "Security"],
    "cybersecurity analyst": ["Security Fundamentals", "Threats", "Network Security", "Incident Response", "Governance"],
    "product manager": ["Product Strategy", "Discovery", "Metrics", "Execution", "Stakeholder Management"],
    "qa engineer": ["Testing Fundamentals", "Automation", "Strategy", "Quality", "Reliability"],
    "ui/ux designer": ["UX Fundamentals", "Design Process", "Design Systems", "Research", "Accessibility"],
}


def normalize_text(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", normalize_text(text)).strip("_")


def infer_topic(question: str, role: str) -> str:
    lowered = normalize_text(question)
    checks = [
        (("system design", "design a", "design an", "distributed", "scal", "availability"), "System Design"),
        (("data structure", "array", "linked list", "tree", "graph", "hash"), "Data Structures"),
        (("algorithm", "complexity", "bfs", "dfs", "sort", "search"), "Algorithms"),
        (("react", "component", "hook", "frontend", "css", "html", "javascript"), "Frontend"),
        (("api", "rest", "endpoint", "http", "microservice"), "APIs"),
        (("database", "sql", "index", "query", "nosql", "cache"), "Databases"),
        (("security", "encryption", "threat", "breach", "incident"), "Security"),
        (("cloud", "aws", "azure", "gcp", "availability zone"), "Cloud"),
        (("test", "automation", "qa", "bug", "coverage"), "Testing"),
        (("product", "feature", "roadmap", "metric", "user"), "Product"),
    ]
    for needles, topic in checks:
        if any(needle in lowered for needle in needles):
            return topic

    role_topics = ROLE_TOPIC_HINTS.get(normalize_text(role), [])
    return role_topics[0] if role_topics else "General"


def build_generic_ideal_answer(question: str, role: str, difficulty: str, topic: str) -> str:
    return (
        f"A strong answer to this {difficulty.lower()} {role} question should directly address {topic}, "
        f"explain the core concept in clear terms, mention why it matters in practice, and include at least one "
        f"concrete example, tradeoff, implementation detail, or real-world scenario related to: {question}"
    )


def build_keywords(question: str, topic: str) -> list[dict]:
    tokens = [
        token for token in re.findall(r"[A-Za-z0-9]+", question)
        if len(token) > 3 and token.lower() not in {
            "what", "when", "where", "which", "would", "should", "could", "about", "there", "their",
            "between", "explain", "describe", "difference", "purpose", "through", "approach",
        }
    ]
    deduped = []
    seen = set()
    for token in tokens:
        key = token.lower()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(token)

    seed_terms = deduped[:4]
    if topic and topic.lower() not in {term.lower() for term in seed_terms}:
        seed_terms.insert(0, topic)

    weights = [30, 25, 25, 20]
    keywords = []
    for idx, term in enumerate(seed_terms[:4]):
        keywords.append({"term": term, "weight": weights[idx]})

    if not keywords:
        keywords = [{"term": topic or "Core Concept", "weight": 100}]

    return keywords


def main():
    with open(ANSWER_DATASET_PATH, "r", encoding="utf-8") as file_obj:
        answer_dataset = json.load(file_obj)

    with open(QUESTION_BANK_PATH, "r", encoding="utf-8") as file_obj:
        question_bank = json.load(file_obj)

    existing_map = {}
    role_counters = defaultdict(int)
    merged = []

    for item in answer_dataset:
        key = (
            normalize_text(item.get("role")),
            normalize_text(item.get("difficulty")),
            normalize_text(item.get("question")),
        )
        existing_map[key] = item
        merged.append(item)
        role_counters[slugify(item.get("role", "role"))] += 1

    for role, buckets in question_bank.items():
        role_slug = slugify(role)
        for difficulty, questions in buckets.items():
            for question in questions:
                key = (normalize_text(role), normalize_text(difficulty), normalize_text(question))
                if key in existing_map:
                    continue

                role_counters[role_slug] += 1
                topic = infer_topic(question, role)
                generated = {
                    "id": f"{role_slug}_{role_counters[role_slug]:03d}",
                    "role": role,
                    "difficulty": difficulty,
                    "topic": topic,
                    "question": question,
                    "ideal_answer": build_generic_ideal_answer(question, role, difficulty, topic),
                    "keywords": build_keywords(question, topic),
                }
                merged.append(generated)
                existing_map[key] = generated

    merged.sort(key=lambda item: (item["role"], item["difficulty"], item["question"]))

    with open(ANSWER_DATASET_PATH, "w", encoding="utf-8") as file_obj:
        json.dump(merged, file_obj, indent=2, ensure_ascii=False)

    counts = defaultdict(lambda: defaultdict(int))
    for item in merged:
        counts[item["role"]][item["difficulty"]] += 1

    print(f"Merged dataset written to {ANSWER_DATASET_PATH}")
    print(f"Total entries: {len(merged)}")
    for role in sorted(counts):
        print(role, dict(sorted(counts[role].items())))


if __name__ == "__main__":
    main()
