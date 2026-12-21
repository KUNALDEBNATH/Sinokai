var BRAND_LOGO_URL = "https://sinokai-frontend.onrender.com/sinokai-logo.png";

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

    var brandLogo = fetchBrandLogo();

    MailApp.sendEmail({
      to: inbox,
      subject: "New Sinokai website inquiry",
      body: payload.text,
      htmlBody: payload.html,
      replyTo: payload.replyTo,
      name: "Sinokai Website"
    });

    var receipt = {
      to: payload.email,
      subject: "Thanks for getting in touch with Sinokai",
      body: buildConfirmationText(payload),
      htmlBody: buildConfirmationHtml(payload, Boolean(brandLogo)),
      replyTo: inbox,
      name: "Sinokai team"
    };
    if (brandLogo) {
      receipt.inlineImages = { sinokaiLogo: brandLogo };
    }
    MailApp.sendEmail(receipt);
    return jsonOutput({ ok: true, receiptSent: true });
  } catch (error) {
    console.error("Contact inquiry email failed: " + error.name);
    return jsonOutput({ ok: false, error: "email_delivery_failed" });
  }
}

function fetchBrandLogo() {
  try {
    var response = UrlFetchApp.fetch(BRAND_LOGO_URL, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) {
      console.error("Sinokai logo request failed with HTTP " + response.getResponseCode());
      return null;
    }

    var logo = response.getBlob();
    if (logo.getContentType() !== "image/png") {
      console.error("Sinokai logo request returned an unexpected content type.");
      return null;
    }
    return logo.setName("sinokai-logo.png");
  } catch (error) {
    console.error("Sinokai logo request failed: " + error.name);
    return null;
  }
}

function buildConfirmationText(payload) {
  return [
    "Hi " + payload.firstName + ",",
    "",
    "Thanks for getting in touch with Sinokai. Your inquiry has reached us. We'll review the details and follow up at this email address.",
    "",
    "For reference, here's what you sent:",
    "Company: " + payload.company,
    "Website: " + payload.website,
    "",
    "Project details:",
    payload.problem,
    "",
    "If you'd like to add anything, just reply to this email.",
    "",
    "Best,",
    "Sinokai"
  ].join("\n");
}

function buildConfirmationHtml(payload, includeInlineLogo) {
  var firstName = escapeHtml(payload.firstName);
  var company = escapeHtml(payload.company);
  var website = escapeHtml(payload.website);
  var problem = escapeHtml(payload.problem).replace(/\r?\n/g, "<br>");
  var logoMarkup = includeInlineLogo
    ? '<img src="cid:sinokaiLogo" alt="Sinokai - Engineered Intelligence" width="250" style="display:inline-block;width:250px;max-width:100%;height:auto;border:0;">'
    : '<span style="font-size:17px;font-weight:700;letter-spacing:1px;color:#172a3a;">SINOKAI</span>';
  return [
    '<!doctype html><html><body style="margin:0;padding:32px 16px;color:#202833;background:#ffffff;font-family:Arial,sans-serif;">',
    '<div style="max-width:600px;margin:0 auto;font-size:15px;line-height:1.7;">',
    '<div style="margin:0 0 28px;text-align:center;">' + logoMarkup + '</div>',
    '<h1 style="margin:0 0 20px;font-size:25px;line-height:1.3;color:#172a3a;">Thanks for getting in touch, ' + firstName + '.</h1>',
    '<p style="margin:0 0 18px;">Your inquiry has reached us. We\'ll review the details and follow up at this email address.</p>',
    '<p style="margin:24px 0 8px;font-weight:700;">For reference, here\'s what you sent:</p>',
    '<p style="margin:0 0 8px;"><strong>Company:</strong> ' + company + '</p>',
    '<p style="margin:0 0 8px;"><strong>Website:</strong> ' + website + '</p>',
    '<p style="margin:0 0 4px;font-weight:700;">Project details:</p>',
    '<p style="margin:0 0 20px;white-space:normal;">' + problem + '</p>',
    '<p style="margin:0 0 18px;">If you\'d like to add anything, just reply to this email.</p>',
    '<p style="margin:0;">Best,<br>Sinokai</p>',
    '</div>',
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
