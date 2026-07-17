const { emailQueue } = require("../queues/emailQueue");

// 1. Existing Templates
const welcomeTemplate = require("../email/templates/welcomeTemplate");
const otpTemplate = require("../email/templates/otpTemplate");

// 2. New Enterprise Templates (Using your shortened names)
const resetPasswordTemplate = require("../email/templates/resetPasswordTemplate");
const newLoginTemplate = require("../email/templates/groupInviteTemplate");
const inviteTemplate = require("../email/templates/securityAlertTemplate");
const goodbyeTemplate = require("../email/templates/accountDeletionTemplate");
const notificationTemplate = require("../email/templates/notificationTemplate");

const EmailService = {
  // ==========================================
  // AUTHENTICATION & ONBOARDING
  // ==========================================

  /**
   * Sends a welcome email to newly registered users.
   */
  sendWelcome: async (email, firstName) => {
    await emailQueue.add("sendWelcomeEmail", {
      to: email,
      subject: "Welcome to SAMVOX!",
      html: welcomeTemplate(firstName),
    });
  },

  /**
   * Sends an OTP for registration or password recovery.
   */
  sendOtp: async (email, otp, purpose) => {
    await emailQueue.add("sendOtpEmail", {
      to: email,
      subject: "Your SAMVOX Verification Code",
      html: otpTemplate(otp, purpose),
    });
  },

  /**
   * Sends a confirmation when a password has been successfully reset.
   */
  sendResetPasswordSuccess: async (email, firstName) => {
    await emailQueue.add("sendResetSuccessEmail", {
      to: email,
      subject: "Your Password Has Been Changed",
      html: resetPasswordTemplate(firstName),
    });
  },

  // ==========================================
  // SECURITY & SETTINGS
  // ==========================================

  /**
   * Alerts the user of a login from a new IP address or device.
   */
  sendNewLoginAlert: async (email, firstName, deviceData) => {
    await emailQueue.add("sendSecurityAlertEmail", {
      to: email,
      subject: "Security Alert: New Login to Your Account",
      html: newLoginTemplate(firstName, deviceData),
    });
  },

  /**
   * Confirms account deletion (GDPR compliance).
   */
  sendAccountDeletion: async (email, firstName) => {
    await emailQueue.add("sendGoodbyeEmail", {
      to: email,
      subject: "Your SAMVOX Account Has Been Deleted",
      html: goodbyeTemplate(firstName),
    });
  },

  // ==========================================
  // GROUPS & SOCIAL
  // ==========================================

  /**
   * Sends an email to an external user inviting them to a group.
   */
  sendGroupInvite: async (email, inviterName, groupName, inviteLink) => {
    await emailQueue.add("sendInviteEmail", {
      to: email,
      subject: `${inviterName} invited you to join ${groupName}`,
      html: inviteTemplate(inviterName, groupName, inviteLink),
    });
  },

  // ==========================================
  // BACKGROUND JOBS
  // ==========================================

  /**
   * Sends a digest of unread messages to users who have been offline.
   */
  sendNotificationDigest: async (email, firstName, unreadCount) => {
    await emailQueue.add("sendDigestEmail", {
      to: email,
      subject: `You have ${unreadCount} unread messages on SAMVOX`,
      html: notificationTemplate(firstName, unreadCount),
    });
  }
};

module.exports = EmailService;