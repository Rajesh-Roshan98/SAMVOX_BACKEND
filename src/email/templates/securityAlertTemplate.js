const SanitizeData = require("../../utils/sanitizeData");
const envConfig = require("../../config/envConfig");

const ALERT_COPY = {
  NEW_DEVICE_LOGIN: {
    subject: "SAMVOX Security Alert: New Device Sign-In Detected",
    heading: "New Device Sign-In Detected",
    intro: "Your SAMVOX account was just accessed from a new device or browser.",
  },
  NEW_LOGIN: {
    subject: "SAMVOX Security Alert: New Sign-In to Your Account",
    heading: "New Sign-In Detected",
    intro: "We detected a successful sign-in to your SAMVOX account.",
  },
  PASSWORD_CHANGED: {
    subject: "SAMVOX Security Alert: Your Password Was Changed",
    heading: "Password Changed",
    intro: "Your SAMVOX account password was recently updated and all other active sessions were signed out.",
  },
  ACCOUNT_LOCKED: {
    subject: "SAMVOX Security Alert: Temporary Account Lockout",
    heading: "Temporary Account Lockout",
    intro: "Your SAMVOX account was temporarily locked following multiple failed sign-in attempts.",
  },
  TWO_FACTOR_ENABLED: {
    subject: "SAMVOX Security Alert: Two-Factor Authentication Enabled",
    heading: "Two-Factor Authentication Enabled",
    intro: "Two-Factor Authentication (2FA) was enabled on your SAMVOX account.",
  },
  TWO_FACTOR_DISABLED: {
    subject: "SAMVOX Security Alert: Two-Factor Authentication Disabled",
    heading: "Two-Factor Authentication Disabled",
    intro: "Two-Factor Authentication (2FA) was disabled on your SAMVOX account.",
  },
  SECURITY_SETTINGS_UPDATED: {
    subject: "SAMVOX Security Alert: Security Preferences Updated",
    heading: "Security Preferences Updated",
    intro: "Your SAMVOX account security preferences were recently updated.",
  },
};

/**
 * Generates an HTML email template for new login and account security alerts.
 */
const securityAlertTemplate = ({
  name,
  action = "NEW_LOGIN",
  deviceName,
  ipAddress,
  location,
  message,
  timestamp,
}) => {
  const copy = ALERT_COPY[action] || {
    subject: "SAMVOX Security Alert: Account Activity Detected",
    heading: "Account Security Alert",
    intro: "We noticed important security activity on your SAMVOX account.",
  };

  const safeName = SanitizeData.escapeHtml(name || "there");
  const safeDevice = SanitizeData.escapeHtml(deviceName || "Unknown Device");
  const safeIp = SanitizeData.escapeHtml(ipAddress || "Unknown IP");
  const safeLocation = SanitizeData.escapeHtml(location || "Unknown Location");
  const safeIntro = SanitizeData.escapeHtml(message || copy.intro);
  const clientBaseUrl = (envConfig.clientUrl || "http://localhost:5173").replace(/\/+$/, "");

  const formattedTime = timestamp
    ? new Date(timestamp).toUTCString()
    : new Date().toUTCString();

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">${copy.heading}</h2>
      <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
        Hi ${safeName},<br/><br/>
        ${safeIntro}
      </p>
      
      <div style="background-color: #f3f4f6; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 14px;"><strong>Device:</strong> ${safeDevice}</p>
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 14px;"><strong>IP Address:</strong> ${safeIp}</p>
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 14px;"><strong>Location:</strong> ${safeLocation}</p>
        <p style="margin: 0; color: #374151; font-size: 14px;"><strong>Time (UTC):</strong> ${formattedTime}</p>
      </div>

      <p style="color: #4b5563; font-size: 15px; line-height: 1.6;">
        If this was you, no further action is needed. If you did <strong>not</strong> authorize this activity, reset your password immediately to revoke all active sessions.
      </p>
      
      <div style="margin-top: 28px;">
        <a href="${clientBaseUrl}/forgot-password" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Secure My Account</a>
      </div>
    </div>
    <div style="background-color: #f3f4f6; padding: 20px 40px; text-align: center;">
      <p style="color: #6b7280; font-size: 13px; margin: 0;">&copy; ${new Date().getFullYear()} SAMVOX &mdash; Where Conversations Connect. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;

  return { subject: copy.subject, html };
};

module.exports = securityAlertTemplate;