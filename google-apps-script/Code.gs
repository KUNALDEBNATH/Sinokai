function doPost(event) {
  try {
    var properties = PropertiesService.getScriptProperties();
    var expectedToken = properties.getProperty("CONTACT_WEBHOOK_TOKEN");
    var inbox = properties.getProperty("CONTACT_INBOX_EMAIL");
    if (!expectedToken || !inbox || !event || !event.postData) {
      return jsonOutput({ ok: false, error: "not_configured" });
    }

    var payload = JSON.parse(event.postData.contents || "");
    if (!payload || typeof payload !== "object" || payload.token !== expectedToken) {
      return jsonOutput({ ok: false, error: "unauthorized" });
    }

    var allowedFields = [
      "token", "firstName", "lastName", "email", "replyTo", "phone",
      "company", "website", "problem", "text", "html"
    ];
    if (Object.keys(payload).some(function (key) {
      return allowedFields.indexOf(key) === -1;
    })) {
      return jsonOutput({ ok: false, error: "invalid_request" });
    }

    var limits = {
      firstName: 80,
      lastName: 80,
      email: 254,
      replyTo: 254,
      phone: 40,
      company: 160,
      website: 255,
      problem: 2500,
      text: 6000,
      html: 10000
    };
    var valid = Object.keys(limits).every(function (field) {
      return typeof payload[field] === "string" && payload[field].length <= limits[field];
    });
    if (
      !valid ||
      payload.email !== payload.replyTo ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)
    ) {
      return jsonOutput({ ok: false, error: "invalid_request" });
    }

    if (MailApp.getRemainingDailyQuota() < 2) {
      return jsonOutput({ ok: false, error: "daily_quota_exceeded" });
    }

    MailApp.sendEmail({
      to: inbox,
      subject: "New Sinokai website inquiry",
      body: payload.text,
      htmlBody: payload.html,
      replyTo: payload.replyTo,
      name: "Sinokai Website"
    });

    MailApp.sendEmail({
      to: payload.email,
      subject: "We received your inquiry | Sinokai",
      body: buildConfirmationText(payload),
      htmlBody: buildConfirmationHtml(payload),
      replyTo: inbox,
      name: "Sinokai"
    });
    return jsonOutput({ ok: true, receiptSent: true });
  } catch (error) {
    console.error("Contact inquiry email failed: " + error.name);
    return jsonOutput({ ok: false, error: "email_delivery_failed" });
  }
}

function buildConfirmationText(payload) {
  return [
    "Hello " + payload.firstName + ",",
    "",
    "Thank you for contacting Sinokai. We have received your inquiry and our team will review the details. We will follow up using this email address.",
    "",
    "Your inquiry",
    "Company: " + payload.company,
    "Website: " + payload.website,
    "",
    "Project description:",
    payload.problem,
    "",
    "This is an automated confirmation. You can reply to this email if you have anything to add."
  ].join("\n");
}

function buildConfirmationHtml(payload) {
  var firstName = escapeHtml(payload.firstName);
  var company = escapeHtml(payload.company);
  var website = escapeHtml(payload.website);
  var problem = escapeHtml(payload.problem).replace(/\r?\n/g, "<br>");
  return [
    '<!doctype html><html><body style="margin:0;padding:0;background:#f3f5f7;color:#202833;font-family:Arial,sans-serif;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5f7;padding:28px 12px;"><tr><td align="center">',
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e3e7eb;border-radius:12px;overflow:hidden;">',
    '<tr><td style="padding:24px 30px;background:#172a3a;color:#ffffff;"><div style="font-size:18px;font-weight:700;letter-spacing:2px;">SINOKAI</div><div style="margin-top:5px;font-size:10px;letter-spacing:2px;color:#cbd6df;">ENGINEERED INTELLIGENCE</div></td></tr>',
    '<tr><td style="padding:32px 30px 28px;">',
    '<div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#4f6c83;">Inquiry received</div>',
    '<h1 style="margin:12px 0 14px;font-size:27px;line-height:1.25;font-weight:600;color:#172a3a;">Thank you, ' + firstName + '.</h1>',
    '<p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#4c5863;">We have received your inquiry. Our team will review your project details and follow up using the email address you provided.</p>',
    '<div style="padding:18px 20px;border:1px solid #e5e9ed;border-radius:9px;background:#f8fafb;">',
    '<div style="margin-bottom:13px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#465664;">Your inquiry</div>',
    '<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#25313a;"><strong>Company</strong><br>' + company + '</p>',
    '<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#25313a;"><strong>Website</strong><br>' + website + '</p>',
    '<p style="margin:0;font-size:14px;line-height:1.7;color:#25313a;"><strong>Project description</strong><br>' + problem + '</p>',
    '</div>',
    '<p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#6b7680;">This is an automated confirmation of your submission. Reply to this email if you would like to add anything.</p>',
    '</td></tr></table></td></tr></table>',
    '</body></html>'
  ].join("");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonOutput(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
