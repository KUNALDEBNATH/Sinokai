import json
from unittest.mock import MagicMock, patch

from django.core.cache import cache
from django.test import Client, SimpleTestCase, override_settings

from .contact_email import (
    ContactEmailDeliveryError,
    ContactEmailNotConfigured,
    ContactReceiptNotSentError,
    send_contact_notification,
)


@override_settings(
    CORS_ALLOWED_ORIGINS=["http://localhost:8765"],
    GOOGLE_APPS_SCRIPT_URL="https://script.google.com/macros/s/test/exec",
    GOOGLE_APPS_SCRIPT_TOKEN="test-webhook-token",
    CONTACT_EMAIL_TIMEOUT=15,
    CONTACT_INBOX_EMAIL="kunaldebnathofficial843@gmail.com",
)
class ContactInquiryTests(SimpleTestCase):
    def setUp(self):
        self.client = Client()
        self.payload = {
            "firstName": "Ari",
            "lastName": "Taylor",
            "email": "ari@example.com",
            "phone": "",
            "company": "Example Co",
            "website": "example.com",
            "problem": "We need a custom RAG assistant.",
            "faxNumber": "",
        }
        cache.clear()

    def post_inquiry(self, payload=None, origin="http://localhost:8765"):
        headers = {}
        if origin:
            headers["HTTP_ORIGIN"] = origin
        return self.client.post(
            "/api/contact-inquiries/",
            data=json.dumps(payload if payload is not None else self.payload),
            content_type="application/json",
            **headers,
        )

    @patch("guide.contact_views.send_contact_notification")
    def test_valid_inquiry_is_sent_and_returns_success(self, send_notification):
        response = self.post_inquiry()

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()["ok"])
        self.assertEqual(
            response.json()["message"],
            "Thanks, Ari. Your inquiry is submitted and a confirmation email is on its way. "
            "We'll be in touch soon.",
        )
        inquiry = send_notification.call_args.args[0]
        self.assertEqual(inquiry["website"], "https://example.com")
        self.assertEqual(inquiry["problem"], self.payload["problem"])

    @patch("guide.contact_views.send_contact_notification")
    def test_invalid_email_and_website_are_rejected(self, send_notification):
        payload = dict(self.payload, email="not-an-email", website="not a website")

        response = self.post_inquiry(payload)

        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["fields"])
        self.assertIn("website", response.json()["fields"])
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_unapproved_origin_is_rejected(self, send_notification):
        response = self.post_inquiry(origin="https://untrusted.example")

        self.assertEqual(response.status_code, 403)
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_honeypot_submission_is_rejected(self, send_notification):
        response = self.post_inquiry(dict(self.payload, faxNumber="filled by a bot"))

        self.assertEqual(response.status_code, 400)
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_rate_limit_blocks_sixth_inquiry_for_same_email(self, send_notification):
        responses = [self.post_inquiry() for _ in range(6)]

        self.assertEqual([response.status_code for response in responses], [201] * 5 + [429])
        self.assertEqual(send_notification.call_count, 5)

    @patch("guide.contact_email.urlopen")
    def test_notification_posts_structured_email_to_script_endpoint(self, open_url):
        response = MagicMock()
        response.read.return_value = b'{"ok": true, "receiptSent": true}'
        open_url.return_value.__enter__.return_value = response
        inquiry = {
            "firstName": "Ari",
            "lastName": "Taylor",
            "email": "ari@example.com",
            "phone": "",
            "company": "<Example Co>",
            "website": "https://example.com",
            "problem": "Build <script>alert(1)</script>",
        }

        send_contact_notification(inquiry)

        request = open_url.call_args.args[0]
        payload = json.loads(request.data.decode("utf-8"))
        self.assertEqual(request.full_url, "https://script.google.com/macros/s/test/exec")
        self.assertEqual(open_url.call_args.kwargs["timeout"], 15)
        self.assertEqual(payload["token"], "test-webhook-token")
        self.assertEqual(payload["email"], "ari@example.com")
        self.assertEqual(payload["replyTo"], "ari@example.com")
        self.assertIn("Build <script>alert(1)</script>", payload["text"])
        self.assertIn("&lt;script&gt;", payload["html"])
        self.assertNotIn("to", payload)

    @patch("guide.contact_email.urlopen")
    def test_notification_fails_if_script_rejects_the_email(self, open_url):
        response = MagicMock()
        response.read.return_value = b'{"ok": false, "error": "email_delivery_failed"}'
        open_url.return_value.__enter__.return_value = response

        with self.assertRaises(ContactEmailDeliveryError):
            send_contact_notification(self.payload)

    @patch("guide.contact_email.urlopen")
    def test_notification_rejects_outdated_script_without_receipt_confirmation(self, open_url):
        response = MagicMock()
        response.read.return_value = b'{"ok": true}'
        open_url.return_value.__enter__.return_value = response

        with self.assertRaises(ContactReceiptNotSentError):
            send_contact_notification(self.payload)

    @override_settings(GOOGLE_APPS_SCRIPT_URL="", GOOGLE_APPS_SCRIPT_TOKEN="")
    def test_email_is_not_attempted_without_provider_configuration(self):
        with self.assertRaises(ContactEmailNotConfigured):
            send_contact_notification(self.payload)

    @override_settings(GOOGLE_APPS_SCRIPT_URL="", GOOGLE_APPS_SCRIPT_TOKEN="")
    @patch("guide.contact_views.send_contact_notification")
    def test_endpoint_reports_missing_email_configuration(self, send_notification):
        response = self.post_inquiry()

        self.assertEqual(response.status_code, 503)
        self.assertNotIn("ok", response.json())
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_script_failure_is_reported_without_success(self, send_notification):
        send_notification.side_effect = ContactEmailDeliveryError("upstream failure")

        response = self.post_inquiry()

        self.assertEqual(response.status_code, 502)
        self.assertIn("couldn't send", response.json()["error"])

    @patch("guide.contact_views.send_contact_notification")
    def test_outdated_script_gets_an_actionable_receipt_error(self, send_notification):
        send_notification.side_effect = ContactReceiptNotSentError("no receipt confirmation")

        response = self.post_inquiry()

        self.assertEqual(response.status_code, 502)
        self.assertIn("setup needs updating", response.json()["error"])
