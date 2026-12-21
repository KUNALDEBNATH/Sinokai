import hashlib
import json
import logging

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.utils.decorators import method_decorator
from django.views import View
from django.views.decorators.csrf import csrf_exempt

from .contact_email import (
    ContactEmailDeliveryError,
    ContactEmailNotConfigured,
    ContactReceiptNotSentError,
    send_contact_notification,
)
from .contact_forms import ContactInquiryForm


logger = logging.getLogger(__name__)
MAX_REQUEST_BYTES = 8192
RATE_LIMIT = 5
RATE_LIMIT_SECONDS = 3600
ALLOWED_FIELDS = {
    "firstName",
    "lastName",
    "email",
    "phone",
    "company",
    "website",
    "problem",
    "faxNumber",
}


def _rate_limit_key(email):
    email_hash = hashlib.sha256(email.lower().encode("utf-8")).hexdigest()
    return "contact-inquiry:{}".format(email_hash)


def _reserve_rate_limit(email):
    key = _rate_limit_key(email)
    if cache.add(key, 1, timeout=RATE_LIMIT_SECONDS):
        return key, 1

    try:
        return key, cache.incr(key)
    except ValueError:
        cache.set(key, 1, timeout=RATE_LIMIT_SECONDS)
        return key, 1


def _release_rate_limit(key):
    try:
        cache.decr(key)
    except ValueError:
        logger.warning("Contact inquiry rate-limit counter expired before release.")


@method_decorator(csrf_exempt, name="dispatch")
class ContactInquiryView(View):
    http_method_names = ["post", "options"]

    def post(self, request):
        origin = request.headers.get("Origin")
        if origin and origin not in settings.CORS_ALLOWED_ORIGINS:
            return JsonResponse({"error": "This request origin is not allowed."}, status=403)

        if request.content_type != "application/json":
            return JsonResponse({"error": "Send the inquiry as JSON."}, status=415)

        content_length = request.META.get("CONTENT_LENGTH")
        if content_length:
            try:
                if int(content_length) > MAX_REQUEST_BYTES:
                    return JsonResponse({"error": "The inquiry is too large."}, status=413)
            except ValueError:
                return JsonResponse({"error": "Invalid request size."}, status=400)

        body = request.body
        if len(body) > MAX_REQUEST_BYTES:
            return JsonResponse({"error": "The inquiry is too large."}, status=413)

        try:
            payload = json.loads(body.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"error": "The inquiry request is invalid."}, status=400)

        if not isinstance(payload, dict) or set(payload) - ALLOWED_FIELDS:
            return JsonResponse({"error": "The inquiry request is invalid."}, status=400)
        if any(not isinstance(value, str) for value in payload.values()):
            return JsonResponse({"error": "All inquiry fields must be text."}, status=400)
        if payload.get("faxNumber", "").strip():
            return JsonResponse({"error": "Unable to process this inquiry."}, status=400)

        form = ContactInquiryForm(payload)
        if not form.is_valid():
            errors = {
                field: [item["message"] for item in messages]
                for field, messages in form.errors.get_json_data().items()
            }
            return JsonResponse({"error": "Check the highlighted fields.", "fields": errors}, status=400)

        if not settings.GOOGLE_APPS_SCRIPT_URL or not settings.GOOGLE_APPS_SCRIPT_TOKEN:
            return JsonResponse(
                {"error": "The contact form is temporarily unavailable. Please try again later."},
                status=503,
            )

        inquiry = form.cleaned_data
        rate_key, attempts = _reserve_rate_limit(inquiry["email"])
        if attempts > RATE_LIMIT:
            _release_rate_limit(rate_key)
            return JsonResponse(
                {"error": "Too many inquiries from this email. Please try again later."},
                status=429,
            )

        try:
            send_contact_notification(inquiry)
        except ContactEmailNotConfigured:
            _release_rate_limit(rate_key)
            return JsonResponse(
                {"error": "The contact form is temporarily unavailable. Please try again later."},
                status=503,
            )
        except ContactReceiptNotSentError:
            _release_rate_limit(rate_key)
            logger.error("Google Apps Script did not confirm sending the submitter receipt.")
            return JsonResponse(
                {"error": "The email setup needs updating. Please try again later."},
                status=502,
            )
        except ContactEmailDeliveryError as error:
            _release_rate_limit(rate_key)
            logger.error(
                "Google Apps Script failed to send a contact inquiry (error type: %s).",
                type(error).__name__,
            )
            return JsonResponse(
                {"error": "We couldn't send your inquiry. Please try again in a moment."},
                status=502,
            )

        return JsonResponse({
            "ok": True,
            "message": (
                "Thanks, {}. Your inquiry is submitted and a confirmation email is on its way. "
                "We'll be in touch soon."
            ).format(inquiry["firstName"]),
        }, status=201)
