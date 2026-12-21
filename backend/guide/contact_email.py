import json
from html import escape
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from django.conf import settings


class ContactEmailNotConfigured(Exception):
    pass


class ContactEmailDeliveryError(Exception):
    pass


class ContactReceiptNotSentError(ContactEmailDeliveryError):
    pass


def send_contact_notification(inquiry):
    webhook_url = settings.GOOGLE_APPS_SCRIPT_URL
    webhook_token = settings.GOOGLE_APPS_SCRIPT_TOKEN
    parsed_url = urlsplit(webhook_url)
    if (
        not webhook_token
        or parsed_url.scheme != "https"
        or not parsed_url.netloc
    ):
        raise ContactEmailNotConfigured

    name = "{} {}".format(inquiry["firstName"], inquiry["lastName"])
    fields = (
        ("Name", name),
        ("Email", inquiry["email"]),
        ("Phone", inquiry["phone"] or "Not provided"),
        ("Company", inquiry["company"]),
        ("Website", inquiry["website"]),
    )
    text_details = "\n".join("{}: {}".format(label, value) for label, value in fields)
    text_body = (
        "New Sinokai website inquiry\n\n"
        + text_details
        + "\n\nProject description:\n"
        + inquiry["problem"]
        + "\n"
    )
    html_rows = "".join(
        "<tr><th align=\"left\" style=\"padding:8px 16px 8px 0;color:#52606b;\">"
        + escape(label)
        + "</th><td style=\"padding:8px 0;color:#20262c;\">"
        + escape(value)
        + "</td></tr>"
        for label, value in fields
    )
    html_body = (
        "<div style=\"font-family:Arial,sans-serif;color:#20262c;line-height:1.6\">"
        "<h2 style=\"font-size:20px;margin:0 0 16px\">New Sinokai website inquiry</h2>"
        "<table style=\"border-collapse:collapse\">"
        + html_rows
        + "</table><h3 style=\"font-size:15px;margin:24px 0 8px\">Project description</h3>"
        "<p style=\"white-space:pre-wrap;margin:0\">"
        + escape(inquiry["problem"])
        + "</p></div>"
    )
    payload = {
        "token": webhook_token,
        "firstName": inquiry["firstName"],
        "lastName": inquiry["lastName"],
        "email": inquiry["email"],
        "replyTo": inquiry["email"],
        "phone": inquiry["phone"],
        "company": inquiry["company"],
        "website": inquiry["website"],
        "problem": inquiry["problem"],
        "text": text_body,
        "html": html_body,
    }
    request = Request(
        webhook_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=settings.CONTACT_EMAIL_TIMEOUT) as response:
            response_body = response.read(4096)
    except (URLError, OSError, TimeoutError) as error:
        raise ContactEmailDeliveryError(type(error).__name__) from error

    try:
        result = json.loads(response_body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise ContactEmailDeliveryError("Invalid mail endpoint response.") from error

    if not isinstance(result, dict) or result.get("ok") is not True:
        raise ContactEmailDeliveryError("Google Apps Script did not accept the inquiry.")
    if result.get("receiptSent") is not True:
        raise ContactReceiptNotSentError(
            "Google Apps Script did not confirm the submitter receipt."
        )
    return True
