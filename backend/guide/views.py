"""
views.py
──────────────────────────────────────────────────────────────────────────
Three plain JSON endpoints, same style as SalesIntellect/api.py (class-
based django.views.View + JsonResponse, no DRF). No database, no auth —
the frontend's own Firebase auth is a separate concern; this API is
public/stateless beyond the in-memory per-session buffer in
conversation_memory.py.
"""
from __future__ import annotations
import json
import uuid

from django.http import JsonResponse
from django.views import View
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.conf import settings

from .guide_service import GuideService

_service: GuideService | None = None


def get_service() -> GuideService:
    """Built once per process, lazily, so a missing checkpoint doesn't
    crash startup — see GuideService's `model=None` fallback."""
    global _service
    if _service is None:
        model = None
        weights = settings.GUIDE_MODEL_DIR / "weights_int8.npz"
        config = settings.GUIDE_MODEL_DIR / "config.json"
        tokenizer = settings.GUIDE_MODEL_DIR / "tokenizer.json"
        if weights.exists() and config.exists() and tokenizer.exists():
            from .numpy_infer import SinokaiGuideModel
            model = SinokaiGuideModel(str(weights), str(config), str(tokenizer))
        _service = GuideService(model=model)
    return _service


def _parse_json(request) -> dict:
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return {}


@method_decorator(csrf_exempt, name="dispatch")
class ChatView(View):
    def post(self, request):
        body = _parse_json(request)
        query = (body.get("query") or "").strip()
        session_id = body.get("session_id") or str(uuid.uuid4())

        result = get_service().answer(session_id, query)
        return JsonResponse({**result, "session_id": session_id})


@method_decorator(csrf_exempt, name="dispatch")
class ResetView(View):
    def post(self, request):
        body = _parse_json(request)
        session_id = body.get("session_id")
        if session_id:
            get_service().reset_session(session_id)
        return JsonResponse({"ok": True})


class HealthView(View):
    def get(self, request):
        svc = get_service()
        return JsonResponse({
            "status": "ok",
            "model_loaded": svc.model is not None,
            "kb_chunks": len(svc.rag.chunks),
        })
