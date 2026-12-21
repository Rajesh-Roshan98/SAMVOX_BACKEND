const escapeHtml = (unsafe = "") =>
  String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const buildContactSupportEmail = ({ name, email, subject, message, ipAddress, inquiryId }) => {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");
  const safeIp = escapeHtml(ipAddress || "Unknown");
  const safeId = escapeHtml(inquiryId || "N/A");

  return {
    subject: `[SAMVOX Contact] ${String(subject).replace(/[\r\n]+/g, " ").slice(0, 120)}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; color: #0f172a; line-height: 1.6;">
        <h2 style="margin: 0 0 12px; color: #0f766e;">New Contact Inquiry</h2>
        <p style="margin: 4px 0;"><strong>Inquiry ID:</strong> ${safeId}</p>
        <p style="margin: 4px 0;"><strong>From:</strong> ${safeName} (${safeEmail})</p>
        <p style="margin: 4px 0;"><strong>Subject:</strong> ${safeSubject}</p>
        <p style="margin: 4px 0;"><strong>IP Address:</strong> ${safeIp}</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
        <p style="margin: 0; white-space: pre-wrap;">${safeMessage}</p>
      </div>
    `,
    text: [
      "New SAMVOX Contact Inquiry",
      `Inquiry ID: ${inquiryId || "N/A"}`,
      `From: ${name} (${email})`,
      `Subject: ${subject}`,
      `IP Address: ${ipAddress || "Unknown"}`,
      "",
      message,
    ].join("\n"),
  };
};

const buildContactAutoReplyEmail = ({ name, subject }) => {
  const safeName = escapeHtml(name);
  const safeSubject = escapeHtml(subject);

  return {
    subject: "We received your message — SAMVOX Support",
    html: `
      <div style="font-family: Inter, Arial, sans-serif; color: #0f172a; line-height: 1.6;">
        <h2 style="margin: 0 0 12px; color: #0f766e;">Thanks for reaching out, ${safeName}</h2>
        <p>We received your message regarding <strong>"${safeSubject}"</strong>.</p>
        <p>Our team typically replies within 24 hours (Monday to Saturday). If you did not submit this request, you can safely ignore this email.</p>
        <p style="margin-top: 24px; color: #64748b; font-size: 12px;">— SAMVOX Support Team</p>
      </div>
    `,
    text: [
      `Thanks for reaching out, ${name}`,
      "",
      `We received your message regarding "${subject}".`,
      "Our team typically replies within 24 hours (Monday to Saturday).",
      "",
      "— SAMVOX Support Team",
    ].join("\n"),
  };
};

module.exports = {
  buildContactSupportEmail,
  buildContactAutoReplyEmail,
};