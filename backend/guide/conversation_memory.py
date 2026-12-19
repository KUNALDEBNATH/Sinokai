"""
conversation_memory.py
──────────────────────────────────────────────────────────────────────────
Per-session turn buffer. Kept in-process (a dict keyed by session id) —
not a database — since the guide only needs to remember the current
conversation, not persist across visits. Older turns are collapsed into
a short extractive summary line instead of being dropped outright, so a
long chat doesn't blow the model's small context window.
"""
from __future__ import annotations
from collections import deque, defaultdict
from typing import Deque, Dict, List, Tuple

MAX_TURNS_VERBATIM = 4


class ConversationMemory:
    def __init__(self):
        self._turns: Dict[str, Deque[Tuple[str, str]]] = defaultdict(
            lambda: deque(maxlen=MAX_TURNS_VERBATIM)
        )
        self._summary: Dict[str, str] = defaultdict(str)

    def add(self, session_id: str, user_text: str, bot_text: str) -> None:
        turns = self._turns[session_id]
        if len(turns) == turns.maxlen:
            oldest_user, oldest_bot = turns[0]
            self._summary[session_id] = (
                self._summary[session_id] + f" User earlier asked about: {oldest_user[:80]}."
            ).strip()[-400:]  # keep the rolling summary itself bounded
        turns.append((user_text, bot_text))

    def context_for_prompt(self, session_id: str) -> str:
        parts: List[str] = []
        if self._summary[session_id]:
            parts.append(f"[earlier in this chat] {self._summary[session_id]}")
        for u, b in self._turns[session_id]:
            parts.append(f"User: {u}\nAssistant: {b}")
        return "\n".join(parts)

    def reset(self, session_id: str) -> None:
        self._turns.pop(session_id, None)
        self._summary.pop(session_id, None)
