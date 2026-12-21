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

    if (MailApp.getRemainingDailyQuota() < 1) {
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
    return jsonOutput({ ok: true });
  } catch (error) {
    console.error("Contact inquiry email failed: " + error.name);
    return jsonOutput({ ok: false, error: "email_delivery_failed" });
  }
}

function jsonOutput(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
