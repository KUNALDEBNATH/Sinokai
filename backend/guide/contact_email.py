from html import escape

import resend
from django.conf import settings


class ContactEmailNotConfigured(Exception):
    pass


def send_contact_notification(inquiry):
    if not settings.RESEND_API_KEY or not settings.CONTACT_FROM_EMAIL:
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

    resend.api_key = settings.RESEND_API_KEY
    return resend.Emails.send({
        "from": "Sinokai Website <{}>".format(settings.CONTACT_FROM_EMAIL),
        "to": [settings.CONTACT_INBOX_EMAIL],
        "reply_to": inquiry["email"],
        "subject": "New Sinokai website inquiry",
        "text": text_body,
        "html": html_body,
        "tags": [{"name": "category", "value": "website_inquiry"}],
    })
