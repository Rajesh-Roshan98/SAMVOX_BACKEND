const { sendEmail } = require("../email/mailer");
const logger = require("../config/loggerConfig");
const ApiError = require("../utils/ApiError");
const { STATUS_CODES, ERROR_CODES } = require("../constants");

// 🔥 FIXED: Template Imports are now pointing to the correct files!
const welcomeTemplate = require("../email/templates/welcomeTemplate");
const otpTemplate = require("../email/templates/otpTemplate");
const resetPasswordTemplate = require("../email/templates/resetPasswordTemplate");
const securityAlertTemplate = require("../email/templates/securityAlertTemplate");
const accountDeletionTemplate = require("../email/templates/accountDeletionTemplate");
const groupInviteTemplate = require("../email/templates/groupInviteTemplate");
const notificationTemplate = require("../email/templates/notificationTemplate");
const accountRestoredTemplate = require("../email/templates/accountRestoredTemplate");
const dataExportTemplate = require("../email/templates/dataExportTemplate");
const {
  buildContactSupportEmail,
  buildContactAutoReplyEmail,
} = require("../email/templates/contactInquiryTemplate");

const EmailService = {
  // ==========================================
  // AUTHENTICATION & ONBOARDING
  // ==========================================

  sendWelcomeEmail: async ({ email, name, authProvider, isOAuth }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email is required for welcome email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch acts as the guard for missing or broken templates)
    let subject;
    let html;

    try {
      ({ subject, html } = welcomeTemplate({ name, authProvider, isOAuth }));
    } catch (err) {
      logger.error(`Template Render Error (Welcome): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Welcome template is missing or failed to load.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Welcome template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 3. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Welcome Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver welcome email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendOtpEmail: async ({ email, otp, purpose }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email || !otp || !purpose) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Email, OTP, and purpose are required to send an OTP email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = otpTemplate({ otp, purpose }));
    } catch (err) {
      logger.error(`Template Render Error (OTP): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render OTP email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "OTP template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (OTP Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver OTP email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendPasswordResetEmail: async ({ email, otp, resetLink }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email || !otp || !resetLink) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Email, OTP, and reset link are required to send a password reset email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = resetPasswordTemplate({ otp, resetLink }));
    } catch (err) {
      logger.error(`Template Render Error (Password Reset): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render password reset email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Password reset template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Password Reset Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver password reset email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  // ==========================================
  // SECURITY & SETTINGS
  // ==========================================

  sendSecurityAlertEmail: async ({ email, to, name, message, action, deviceName, ipAddress, location, timestamp }) => {
    const recipient = email || to;

    // 1. Validation check (400 - Client/Caller mistake)
    if (!recipient) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email is required to send a security alert email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = securityAlertTemplate({
        name,
        action: action || "SECURITY_ALERT",
        message,
        deviceName,
        ipAddress,
        location,
        timestamp,
      }));
    } catch (err) {
      logger.error(`Template Render Error (Security Alert): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render security alert email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Security alert template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: recipient,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Security Alert Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver security alert email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendAccountDeletionEmail: async ({ email, deletionExpiresAt, reason }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email || !deletionExpiresAt) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email and deletion expiration date are required to schedule account deletion.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = accountDeletionTemplate({ deletionExpiresAt, reason }));
    } catch (err) {
      logger.error(`Template Render Error (Account Deletion): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render account deletion email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Account deletion template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Account Deletion Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver account deletion email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendAccountRestoredEmail: async ({ email }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email is required to send an account restored email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = accountRestoredTemplate());
    } catch (err) {
      logger.error(`Template Render Error (Account Restored): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render account restored email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Account restored template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Account Restored Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver account restored email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendDataExportEmail: async ({
    email,
    to,
    name,
    format = "json",
    fileName,
    fileContent,
    contentType,
    downloadUrl,
  }) => {
    const recipient = email || to;

    if (!recipient || (!downloadUrl && !fileContent)) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email and either export file content or download URL are required.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    let subject;
    let html;

    try {
      ({ subject, html } = dataExportTemplate({ name, format, fileName, downloadUrl }));
    } catch (err) {
      logger.error(`Template Render Error (Data Export): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render data export email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Data export template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    const attachments = fileContent
      ? [
          {
            filename: fileName || `samvox-data-export.${format}`,
            content: Buffer.isBuffer(fileContent) ? fileContent : Buffer.from(fileContent, "utf-8"),
            contentType:
              contentType || (format === "html" ? "text/html; charset=utf-8" : "application/json"),
          },
        ]
      : [];

    try {
      await sendEmail({
        to: recipient,
        subject,
        html,
        attachments,
      });
    } catch (err) {
      logger.error(`EmailService Error (Data Export Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver data export email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendDigestEmail: async ({ email, name, count, breakdown = {}, highlights = [] }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email || !name || count === undefined || count === null) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email, name, and unread count are required for digest email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = notificationTemplate({ name, count, breakdown, highlights }));
    } catch (err) {
      logger.error(`Template Render Error (Digest Notification): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render digest email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Digest notification template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Digest Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver digest email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  // ==========================================
  // GROUPS & NOTIFICATIONS
  // ==========================================

  sendGroupInviteEmail: async ({ email, inviterName, groupName, inviteLink }) => {
    // 1. Validation check (400 - Client/Caller mistake)
    if (!email || !inviterName || !groupName || !inviteLink) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Recipient email, inviter name, group name, and invite link are required to send a group invite email.",
        [],
        ERROR_CODES.SYS_008
      );
    }

    // 2. Render content from template (Generic try/catch guard)
    let subject;
    let html;

    try {
      ({ subject, html } = groupInviteTemplate({ inviterName, groupName, inviteLink }));
    } catch (err) {
      logger.error(`Template Render Error (Group Invite): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Failed to render group invite email template.",
        [],
        ERROR_CODES.SYS_006
      );
    }

    // 3. Validate that template generated non-empty subject and html content
    if (!subject || !html) {
      throw new ApiError(
        STATUS_CODES.INTERNAL_SERVER_ERROR,
        "Group invite template failed to generate valid subject or HTML content.",
        [],
        ERROR_CODES.SYS_009
      );
    }

    // 4. Delivery check (503 - External provider / SMTP failure)
    try {
      await sendEmail({
        to: email,
        subject,
        html,
      });
    } catch (err) {
      logger.error(`EmailService Error (Group Invite Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver group invite email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  // ==========================================
  // CONTACT US MODULE
  // ==========================================

  sendContactInquiryEmail: async ({ inquiryId, name, email, subject, message, ipAddress }) => {
    const supportInbox = process.env.SUPPORT_EMAIL || process.env.SMTP_USER;
    if (!supportInbox) {
      logger.warn("SUPPORT_EMAIL / SMTP_USER not configured; skipping support inbox email.");
      return;
    }

    const { subject: mailSubject, html, text } = buildContactSupportEmail({
      inquiryId,
      name,
      email,
      subject,
      message,
      ipAddress,
    });

    try {
      await sendEmail({ to: supportInbox, subject: mailSubject, html, text });
    } catch (err) {
      logger.error(`EmailService Error (Contact Inquiry Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver contact inquiry email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  sendContactAutoReplyEmail: async ({ email, name, subject }) => {
    if (!email) return;

    const { subject: mailSubject, html, text } = buildContactAutoReplyEmail({
      name,
      subject,
    });

    try {
      await sendEmail({ to: email, subject: mailSubject, html, text });
    } catch (err) {
      logger.error(`EmailService Error (Contact Auto-Reply Delivery): ${err.message}`);
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Failed to deliver contact auto-reply email.",
        [],
        ERROR_CODES.SYS_007
      );
    }
  },

  // ==========================================
  // GENERIC / FALLBACK DISPATCH
  // ==========================================

  sendCustomEmail: async ({ to, email, subject, html }) => {
    try {
      const recipient = to || email;
      if (recipient && html) {
        await sendEmail({ to: recipient, subject: subject || "SAMVOX Notification", html });
      }
    } catch (err) {
      logger.error(`EmailService Error (Custom Email): ${err.message}`);
    }
  }
};

module.exports = EmailService;