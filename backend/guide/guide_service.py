"""
guide_service.py
──────────────────────────────────────────────────────────────────────────
The single entry point api.py's /api/guide-chat/ view should call.
Pipeline, cheapest checks first (matches the original repo's philosophy
in domain_guard.py — rule-based checks before any model runs):

  1. domain guard      -> reject / allow (no model call if rejected)
  2. identity question -> fixed branded answer (no model call)
  3. memory lookup      -> prior turns for this session
  4. RAG retrieve       -> top company-knowledge chunks (+ any uploaded
                            doc chunks for this session)
  5. LLM generate        -> numpy_infer, grounded in the retrieved text
  6. memory update
"""
from __future__ import annotations
from typing import Dict, List, Optional
import re

from .sinokai_domain_guard import is_in_domain, is_greeting, decline_message
from .conversation_memory import ConversationMemory
from .sinokai_rag import SinokaiRAG

BOT_NAME = "Sinokai Guide"
IDENTITY_RESPONSE = (
    "I'm the Sinokai Guide — a small, purpose-built assistant that answers "
    "questions about Sinokai: our AI models, the marketplace, custom "
    "development process, and pricing. I'm grounded in Sinokai's own "
    "published information rather than general knowledge."
)
_IDENTITY_PATTERNS = ("who are you", "what are you", "your name", "who made you",
                       "who built you", "introduce yourself")


def _is_identity_question(q: str) -> bool:
    ql = q.lower()
    return any(p in ql for p in _IDENTITY_PATTERNS)


def _grounded_model_answer(raw_answer: str, context_text: str) -> str:
    answer = (raw_answer or "").strip()
    if not answer:
        return ""

    lowered_answer = answer.lower()
    if any(marker in lowered_answer for marker in ("<ctx>", "<faq>", "<sep>", "<bos>", "<eos>")):
        return ""

    answer_words = [w for w in re.findall(r"[a-z0-9'-]+", lowered_answer) if len(w) > 2]
    context_words = set(re.findall(r"[a-z0-9'-]+", context_text.lower()))
    if len(answer_words) < 5:
        return ""
    unique_ratio = len(set(answer_words)) / len(answer_words)
    if unique_ratio < 0.55:
        return ""
    grounded_words = sum(word in context_words for word in answer_words)
    if grounded_words / len(answer_words) < 0.45:
        return ""
    normalized_answer = " ".join(answer.lower().split())
    normalized_context = " ".join(context_text.lower().split())
    context_prefixes = [
        " ".join(chunk.lower().split())[:48]
        for chunk in context_text.split("\n")
        if len(" ".join(chunk.lower().split())) >= 48
    ]
    if not any(normalized_answer.startswith(prefix) for prefix in context_prefixes):
        return ""
    return answer


class GuideService:
    def __init__(self, model=None):
        """`model` is a SinokaiGuideModel from numpy_infer.py. It's optional
        at construction time so the service still works (RAG-only, no
        generation) before a trained checkpoint exists — useful for wiring
        up the API and frontend before training finishes."""
        self.model = model
        self.rag = SinokaiRAG()
        self.memory = ConversationMemory()
        self._session_docs: Dict[str, List[str]] = {}

    def add_session_document_chunks(self, session_id: str, chunks: List[str]) -> None:
        self._session_docs.setdefault(session_id, []).extend(chunks)

    def reset_session(self, session_id: str) -> None:
        self.memory.reset(session_id)
        self._session_docs.pop(session_id, None)

    def answer(self, session_id: str, query: str) -> Dict:
        query = (query or "").strip()
        if not query:
            return {"answer": decline_message(), "grounded_on": [], "declined": True}

        if not is_in_domain(query):
            return {"answer": decline_message(), "grounded_on": [], "declined": True}

        if is_greeting(query):
            reply = "Hi! Ask me anything about Sinokai — our models, pricing, or how we build custom AI."
            self.memory.add(session_id, query, reply)
            return {"answer": reply, "grounded_on": [], "declined": False}

        if _is_identity_question(query):
            self.memory.add(session_id, query, IDENTITY_RESPONSE)
            return {"answer": IDENTITY_RESPONSE, "grounded_on": [], "declined": False}

        extra = self._session_docs.get(session_id)
        hits = self.rag.retrieve(query, k=3, extra_texts=extra)
        context_text = "\n".join(h[0] for h in hits)
        history = self.memory.context_for_prompt(session_id)

        if self.model is None:
            # No trained checkpoint yet: fall back to returning the
            # grounded context directly rather than inventing an answer.
            answer = context_text if context_text else decline_message()
        else:
            prompt = (
                f"<ctx>{context_text}<sep>{history}<sep>"
                f"<faq>{query}<sep>"
            )
            raw = self.model.generate(prompt, max_new_tokens=24)
            generated = _grounded_model_answer(raw, context_text)
            answer = generated or context_text

        self.memory.add(session_id, query, answer)
        return {"answer": answer, "grounded_on": [h[0][:120] for h in hits], "declined": False}
