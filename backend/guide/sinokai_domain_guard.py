"""
sinokai_domain_guard.py
──────────────────────────────────────────────────────────────────────────
Same strategy as SalesIntellect/domain_guard.py: rule-based keyword +
fuzzy matching, no model call, no latency cost, fully deterministic.
Kept separate from the sales-domain version since the vocabulary is
company/product/pricing, not enquiries/appointments/feedback.
"""
from __future__ import annotations
import re

COMPANY_DOMAIN_WORDS = {
    "sinokai", "company", "sinokai's", "you", "your", "yours",
    "llm", "llms", "model", "models", "ai", "rag", "retrieval",
    "fine-tune", "fine-tuning", "finetune", "finetuning", "agent", "agents",
    "marketplace", "pricing", "price", "cost", "quote", "license", "licensing",
    "subscription", "deploy", "deployment", "hosted", "private", "on-prem",
    "on-premises", "api", "access", "document", "intelligence", "support",
    "triage", "financial", "finance", "enterprise", "knowledge", "workflow",
    "custom", "development", "build", "advise", "operate", "discovery",
    "architecture", "process", "project", "inquiry", "own", "ownership",
    "data", "own data", "contract", "service", "services", "product",
    "products", "team", "about", "faq",
    "technology", "stack", "demo", "sample",
}
# NOTE: deliberately no bare "what"/"who"/"how"/"question" here — those
# match almost any question regardless of topic. Genuine company
# questions ("what do you build", "who owns the model") still match via
# "you"/"your"/"own" etc. above.

_GREETING_WORDS = {
    "hi", "hello", "hey", "hii", "hiii", "good morning", "good afternoon",
    "good evening", "thanks", "thank you", "ok", "okay", "bye", "goodbye",
}

_OFF_TOPIC_DECLINE = (
    "I can only help with questions about Sinokai — our AI models, the "
    "marketplace, custom development process, pricing, and how we work. "
    "Could you ask something along those lines?"
)


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower().strip())


def is_greeting(query: str) -> bool:
    return _normalize(query) in _GREETING_WORDS


def is_in_domain(query: str) -> bool:
    q = _normalize(query)
    if not q:
        return False
    if is_greeting(q):
        return True
    words = set(re.findall(r"[a-z']+", q))
    if words & COMPANY_DOMAIN_WORDS:
        return True
    # fuzzy: stem a couple of common suffixes
    stems = {w.rstrip("s").rstrip("ing").rstrip("ed") for w in words}
    return bool(stems & {w.rstrip("s").rstrip("ing").rstrip("ed") for w in COMPANY_DOMAIN_WORDS})


def decline_message() -> str:
    return _OFF_TOPIC_DECLINE
