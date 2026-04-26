import json
import os
import re
from sentence_transformers import SentenceTransformer, util
import torch

class ScoringEngine:
    def __init__(self):
        self.data_path = os.path.join(os.path.dirname(__file__), "..", "DATA", "enriched_question_bank.json")
        self.questions_bank = {}
        self.load_bank()
        # Load a lightweight model for speed (approx 80MB)
        self.model = SentenceTransformer('all-MiniLM-L6-v2')
        print("🚀 [ScoringEngine] Local Semantic Model Loaded.")

    def load_bank(self):
        try:
            if os.path.exists(self.data_path):
                with open(self.data_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    for q in data:
                        self.questions_bank[q["id"]] = q
                print(f"✅ [ScoringEngine] Loaded {len(self.questions_bank)} enriched questions.")
        except Exception as e:
            print(f"❌ [ScoringEngine] Error loading bank: {e}")

    def evaluate_answer(self, question_id, transcript):
        """
        Deterministic scoring: 40% Keyword Match + 60% Semantic Similarity
        """
        if not question_id or question_id not in self.questions_bank:
            return None # Fallback to AI scoring if not in static bank

        q_data = self.questions_bank[question_id]
        ideal_answer = q_data.get("ideal_answer", "")
        keywords = q_data.get("keywords", [])

        # 1. Keyword Scoring (40%)
        keyword_score = 0
        matched_terms = []
        clean_transcript = transcript.lower()
        
        for kw in keywords:
            term = kw["term"].lower()
            weight = kw["weight"]
            # Check for exact term or fuzzy match
            if term in clean_transcript:
                keyword_score += weight
                matched_terms.append(kw["term"])
        
        # Cap keyword score at 100 before weighting
        keyword_score = min(100, keyword_score)

        # 2. Semantic Similarity (60%)
        semantic_score = 0
        if ideal_answer and transcript:
            emb1 = self.model.encode(transcript, convert_to_tensor=True)
            emb2 = self.model.encode(ideal_answer, convert_to_tensor=True)
            cosine_scores = util.cos_sim(emb1, emb2)
            similarity = cosine_scores.item()
            # Normalize: usually 0.3-0.5 is a 'good' starting match, 0.7+ is excellent
            # We scale it to be more user-friendly
            semantic_score = min(100, max(0, (similarity * 100)))

        # 3. Hybrid Calculation
        final_score = (keyword_score * 0.4) + (semantic_score * 0.6)
        
        return {
            "score": round(final_score),
            "keyword_score": round(keyword_score),
            "semantic_score": round(semantic_score),
            "matched_keywords": matched_terms,
            "is_static": True
        }

scoring_engine = ScoringEngine()
