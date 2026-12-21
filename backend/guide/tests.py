import json
import smtplib
from unittest.mock import patch

from django.core.cache import cache
from django.test import Client, SimpleTestCase, override_settings

from .contact_email import (
    ContactEmailDeliveryError,
    ContactEmailNotConfigured,
    send_contact_notification,
)


@override_settings(
    CORS_ALLOWED_ORIGINS=["http://localhost:8765"],
    GMAIL_SMTP_USER="website@gmail.com",
    GMAIL_APP_PASSWORD="test-app-password",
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

    @patch("guide.contact_email.EmailMultiAlternatives")
    def test_notification_uses_gmail_sender_reply_to_and_escapes_html(self, email_message):
        email_message.return_value.send.return_value = 1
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

        subject, text_body = email_message.call_args.args
        self.assertEqual(subject, "New Sinokai website inquiry")
        self.assertIn("Build <script>alert(1)</script>", text_body)
        self.assertEqual(email_message.call_args.kwargs["from_email"], "website@gmail.com")
        self.assertEqual(email_message.call_args.kwargs["to"], ["kunaldebnathofficial843@gmail.com"])
        self.assertEqual(email_message.call_args.kwargs["reply_to"], ["ari@example.com"])
        html_body = email_message.return_value.attach_alternative.call_args.args[0]
        self.assertIn("&lt;script&gt;", html_body)
        email_message.return_value.send.assert_called_once_with(fail_silently=False)

    @patch("guide.contact_email.EmailMultiAlternatives")
    def test_notification_fails_if_smtp_reports_no_messages_sent(self, email_message):
        email_message.return_value.send.return_value = 0

        with self.assertRaises(ContactEmailDeliveryError):
            send_contact_notification(self.payload)

    @override_settings(GMAIL_SMTP_USER="", GMAIL_APP_PASSWORD="")
    def test_email_is_not_attempted_without_provider_configuration(self):
        with self.assertRaises(ContactEmailNotConfigured):
            send_contact_notification(self.payload)

    @override_settings(GMAIL_SMTP_USER="", GMAIL_APP_PASSWORD="")
    @patch("guide.contact_views.send_contact_notification")
    def test_endpoint_reports_missing_email_configuration(self, send_notification):
        response = self.post_inquiry()

        self.assertEqual(response.status_code, 503)
        self.assertNotIn("ok", response.json())
        send_notification.assert_not_called()

    @patch("guide.contact_views.send_contact_notification")
    def test_smtp_failure_is_reported_without_success(self, send_notification):
        send_notification.side_effect = smtplib.SMTPAuthenticationError(
            535, b"Authentication failed"
        )

        response = self.post_inquiry()

        self.assertEqual(response.status_code, 502)
        self.assertIn("couldn't send", response.json()["error"])
