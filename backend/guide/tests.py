import json
from unittest.mock import patch

from django.core.cache import cache
from django.test import Client, SimpleTestCase, override_settings
from resend.exceptions import ResendError

from .contact_email import ContactEmailNotConfigured, send_contact_notification


@override_settings(
    CORS_ALLOWED_ORIGINS=["http://localhost:8765"],
    RESEND_API_KEY="test-api-key",
    CONTACT_FROM_EMAIL="website@example.com",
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
        self.assertEqual(response.json()["message"], "Thanks, Ari. Your inquiry has been sent. We'll be in touch soon.")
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

    @patch("guide.contact_email.resend.Emails.send")
    def test_notification_uses_sender_reply_to_and_escapes_html(self, send_email):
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

        params = send_email.call_args.args[0]
        self.assertEqual(params["to"], ["kunaldebnathofficial843@gmail.com"])
        self.assertEqual(params["reply_to"], "ari@example.com")
        self.assertIn("Build <script>alert(1)</script>", params["text"])
        self.assertIn("&lt;script&gt;", params["html"])
        self.assertEqual(params["from"], "Sinokai Website <website@example.com>")

    @override_settings(RESEND_API_KEY="", CONTACT_FROM_EMAIL="")
    def test_email_is_not_attempted_without_provider_configuration(self):
        with self.assertRaises(ContactEmailNotConfigured):
            send_contact_notification(self.payload)

    @override_settings(RESEND_API_KEY="", CONTACT_FROM_EMAIL="")
    @patch("guide.contact_views.send_contact_notification")
    def test_endpoint_reports_missing_email_configuration(self, send_notification):
        response = self.post_inquiry()

        self.assertEqual(response.status_code, 503)
        self.assertNotIn("ok", response.json())
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_provider_failure_is_reported_without_success(self, send_notification):
        send_notification.side_effect = ResendError(
            code=500,
            error_type="InternalServerError",
            message="Provider unavailable",
            suggested_action="Retry later",
        )

        response = self.post_inquiry()

        self.assertEqual(response.status_code, 502)
        self.assertIn("couldn't send", response.json()["error"])
