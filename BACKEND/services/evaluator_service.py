import time
import os

class EvaluatorService:
    def __init__(self):
        self._model = None
        self._loaded = False
        
    @property
    def model(self):
        if not self._loaded:
            print("[EvaluatorService] Loading semantic matching model (all-MiniLM-L6-v2) on first use...")
            try:
                from sentence_transformers import SentenceTransformer
                # all-MiniLM-L6-v2 is fast and excellent for semantic textual similarity
                self._model = SentenceTransformer('all-MiniLM-L6-v2')
            except Exception as e:
                print(f"[EvaluatorService] Failed to load model: {e}")
            self._loaded = True
        return self._model

    def evaluate_answer(self, transcript: str, ideal_answer: str, question_text: str = "") -> dict:
        """
        Calculates cosine similarity between user transcript and the ideal answer.
        Returns a dict matching the structure that Gemini returns.
        """
        start_time = time.time()
        
        if not ideal_answer or not transcript or not self.model:
            return None # fallback to Gemini if model fails or no ideal answer
            
        try:
            from sentence_transformers import util
            
            # 1. Compute Embeddings
            transcript_emb = self.model.encode(transcript, convert_to_tensor=True)
            ideal_emb = self.model.encode(ideal_answer, convert_to_tensor=True)
            
            # 2. Compute Cosine Similarity
            cosine_scores = util.cos_sim(transcript_emb, ideal_emb)
            score_val = cosine_scores[0][0].item()
            
            # Convert to a 0-100 scale.
            similarity_percentage = max(0.0, min(100.0, score_val * 100.0))
            
            latency = time.time() - start_time
            print(f"[EvaluatorService] ✨ Fast Match Score: {similarity_percentage:.1f}% (took {latency:.3f}s)")
            
            # 3. Create synthetic Gemini-like response based on brackets
            if similarity_percentage >= 75.0:
                relevance = min(100, int(similarity_percentage + 15))
                depth = min(95, int(similarity_percentage + 5))
                comm = 85 
                feedback = "Excellent answer. You articulated the core concepts well and matched the expected outcome."
                tips = ["Keep explanations concise", "Consider adding a brief personal anecdote next time", "Good use of relevant terminology"]
            elif similarity_percentage >= 55.0:
                relevance = int(similarity_percentage + 10)
                depth = int(similarity_percentage)
                comm = 75
                feedback = "Good effort, but your answer missed some key specifics found in the ideal response."
                tips = ["Review the core themes of this question", "Provide more concrete details in your explanation", "Ensure you address every part of the prompt"]
            else:
                relevance = max(20, int(similarity_percentage + 20))
                depth = max(20, int(similarity_percentage + 10))
                comm = 65
                feedback = "Your answer wandered off-topic or didn't directly address the main points of the question."
                tips = ["Listen closely to what the question asks", "Structure your answer before speaking", "Study the ideal model answer"]

            result = {
                "relevance": relevance,
                "depth": depth,
                "communication": comm,
                "feedback": feedback,
                "tips": tips,
                "hint": ideal_answer,
                "_evaluation_source": "hybrid_semantic_matcher",
                "similarity_score": round(similarity_percentage, 1)
            }
            return result
            
        except Exception as e:
            print(f"[EvaluatorService] Semantic match failed: {e}")
            return None

evaluator_service = EvaluatorService()
