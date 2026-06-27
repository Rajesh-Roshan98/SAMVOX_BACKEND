const nodemailer = require("nodemailer");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

// Configure the SMTP transporter (e.g., Gmail, AWS SES, SendGrid)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: process.env.SMTP_PORT || 587,
  secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER, // Your email address
    pass: process.env.SMTP_PASS, // Your app password
  },
});

/**
 * Sends an email using the configured transporter.
 * @param {Object} options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML content of the email
 */
const sendEmail = async ({ to, subject, html }) => {
  try {
    const mailOptions = {
      from: `"Support Team" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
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
