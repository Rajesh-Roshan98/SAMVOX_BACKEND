const nodemailer = require("nodemailer");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

/**
 * Configures the SMTP transporter (e.g., Gmail, AWS SES, SendGrid).
 * Uses the centralized envConfig file as the single source of truth.
 */
const transporter = nodemailer.createTransport({
  host: envConfig.email.smtpHost || "smtp.gmail.com",
  port: envConfig.email.smtpPort,
  // Auto-detect secure connection based on the port number
  secure: envConfig.email.smtpPort === 465, 
  auth: {
    user: envConfig.email.smtpUser,
    pass: envConfig.email.smtpPass,
  },
});

/**
 * Sends an email using the configured NodeMailer transporter.
 * @param {Object} options - The email configuration options.
 * @param {string} options.to - The recipient's email address.
 * @param {string} options.subject - The subject line of the email.
 * @param {string} options.html - The fully compiled HTML content of the email.
 * @returns {Promise<Object>} Information about the sent email message.
 * @throws {Error} Throws a generic delivery error if the SMTP connection fails.
 */
const sendEmail = async ({ to, subject, html, attachments = [] }) => {
  try {
    // Uses the fromName and fromEmail from your config, falling back to smtpUser if needed
    const senderName = envConfig.email.fromName || "SAMVOX Support";
    const senderEmail = envConfig.email.fromEmail || envConfig.email.smtpUser;

    const mailOptions = {
      from: `"${senderName}" <${senderEmail}>`,
      to,
      subject,
      html,
      ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {}),
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info(`📧 Email sent to ${to} [Message ID: ${info.messageId}]`);
    return info;
  } catch (error) {
    logger.error(`❌ Failed to send email to ${to}: ${error.message}`);
    throw new Error("Email delivery failed");
  }
};

module.exports = { sendEmail };