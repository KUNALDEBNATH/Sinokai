"""
sinokai_rag.py
──────────────────────────────────────────────────────────────────────────
Retrieval for the company guide: TF-IDF over knowledge/sinokai_kb.json
chunks, plus any documents a visitor uploads in the current session
(kept in memory only — nothing uploaded is persisted to disk).

Deliberately scikit-learn's TfidfVectorizer + cosine similarity instead
of sentence-transformers/faiss: for a few dozen-to-hundred short company
chunks, exact TF-IDF retrieval is plenty accurate, costs ~0MB of extra
disk beyond scikit-learn (already needed for domain_guard-style fuzzy
matching elsewhere in the original repo), and skips pulling in a second
embedding model entirely.
"""
from __future__ import annotations
import json
from pathlib import Path
from typing import List, Tuple

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

KB_PATH = Path(__file__).parent / "knowledge" / "sinokai_kb.json"


class SinokaiRAG:
    def __init__(self, kb_path: Path = KB_PATH):
        kb = json.loads(kb_path.read_text())
        self.chunks = kb["chunks"]
        self.texts = [c["text"] for c in self.chunks]
        self.vectorizer = TfidfVectorizer(stop_words="english")
        self.matrix = self.vectorizer.fit_transform(self.texts)

    def retrieve(self, query: str, k: int = 3, extra_texts: List[str] = None) -> List[Tuple[str, float]]:
        texts = self.texts
        matrix = self.matrix
        if extra_texts:
            # Rebuild quickly over base + session-uploaded chunks (small corpora -> cheap).
            texts = self.texts + extra_texts
            matrix = self.vectorizer.transform(texts)
        qvec = self.vectorizer.transform([query])
        sims = cosine_similarity(qvec, matrix)[0]
        ranked = sorted(range(len(texts)), key=lambda i: -sims[i])[:k]
        return [(texts[i], float(sims[i])) for i in ranked if sims[i] > 0]
