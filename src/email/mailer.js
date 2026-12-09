const nodemailer = require("nodemailer");
const MailComposer = require("nodemailer/lib/mail-composer");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

/**
 * Configures the SMTP transporter (used as fallback when Gmail REST API is not configured).
 * Includes explicit timeouts so blocked SMTP ports fail fast instead of hanging.
 */
const transporter = nodemailer.createTransport({
  host: envConfig.email.smtpHost || "smtp.gmail.com",
  port: envConfig.email.smtpPort,
  secure: envConfig.email.smtpPort === 465,
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
  auth: {
    user: envConfig.email.smtpUser,
    pass: envConfig.email.smtpPass,
  },
});

const hasGmailApiConfig = () =>
  Boolean(
    envConfig.email.gmailClientId &&
      envConfig.email.gmailClientSecret &&
      envConfig.email.gmailRefreshToken
  );

const buildRawMimeMessage = (mailOptions) =>
  new Promise((resolve, reject) => {
    const mail = new MailComposer(mailOptions);
    mail.compile().build((err, message) => {
      if (err) return reject(err);
      const encoded = message
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      return resolve(encoded);
    });
  });

const getGmailAccessToken = async () => {
  const body = new URLSearchParams({
    client_id: envConfig.email.gmailClientId,
    client_secret: envConfig.email.gmailClientSecret,
    refresh_token: envConfig.email.gmailRefreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to refresh Gmail OAuth token");
  }
  return data.access_token;
};

const sendViaGmailApi = async (mailOptions) => {
  const [accessToken, raw] = await Promise.all([
    getGmailAccessToken(),
    buildRawMimeMessage(mailOptions),
  ]);

  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `Gmail API error (${res.status})`);
  }
  return { messageId: data.id };
};

/**
 * Sends an email via Gmail REST API (HTTPS port 443, when configured) or SMTP fallback.
 */
const sendEmail = async ({ to, subject, html, attachments = [] }) => {
  try {
    const senderName = envConfig.email.fromName || "SAMVOX Support";
    const senderEmail = envConfig.email.fromEmail || envConfig.email.smtpUser;

    const mailOptions = {
      from: `"${senderName}" <${senderEmail}>`,
      to,
      subject,
      html,
      ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {}),
    };

    const info = hasGmailApiConfig()
      ? await sendViaGmailApi(mailOptions)
      : await transporter.sendMail(mailOptions);

    logger.info(`📧 Email sent to ${to} [Message ID: ${info.messageId}]`);
    return info;
  } catch (error) {
    logger.error(`❌ Failed to send email to ${to}: ${error.message}`);
    throw new Error("Email delivery failed");
  }
};

module.exports = { sendEmail };
