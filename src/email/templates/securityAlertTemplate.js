const { FONT_SANS, FONT_MONO, getClientBaseUrl, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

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

  const safeName = escapeHtml(name || "there");
  const safeDevice = escapeHtml(deviceName || "Unknown Device");
  const safeIp = escapeHtml(ipAddress || "Unknown IP");
  const safeLocation = escapeHtml(location || "Unknown Location");
  const safeIntro = escapeHtml(message || copy.intro);
  const clientBaseUrl = getClientBaseUrl();

  const formattedTime = timestamp
    ? new Date(timestamp).toUTCString()
    : new Date().toUTCString();

  const isCritical = action === "ACCOUNT_LOCKED" || action === "TWO_FACTOR_DISABLED";

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Hi <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      ${safeIntro}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="110" valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; font-weight: 600; color: #64748b;">Device</td>
              <td valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; color: #0f172a;">${safeDevice}</td>
            </tr>
            <tr>
              <td width="110" valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; font-weight: 600; color: #64748b;">IP Address</td>
              <td valign="top" style="padding: 5px 0; font-family: ${FONT_MONO}; font-size: 13px; color: #0f172a;">${safeIp}</td>
            </tr>
            <tr>
              <td width="110" valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; font-weight: 600; color: #64748b;">Location</td>
              <td valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; color: #0f172a;">${safeLocation}</td>
            </tr>
            <tr>
              <td width="110" valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; font-weight: 600; color: #64748b;">Time (UTC)</td>
              <td valign="top" style="padding: 5px 0; font-family: ${FONT_SANS}; font-size: 13px; color: #0f172a;">${escapeHtml(formattedTime)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0 0 0;">
      <tr>
        <td style="background-color: #fee2e2; border: 1px solid #fecaca; border-radius: 8px; padding: 14px 16px;">
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #991b1b;">
            <strong>Was this you?</strong> No further action is needed. If you did <strong>not</strong> authorize this activity, review your active sessions or secure your account immediately.
          </p>
        </td>
      </tr>
    </table>

    ${renderButton({ href: `${clientBaseUrl}/forgot-password`, label: "Secure My Account", variant: "danger" })}`;

  const html = renderEmailLayout({
    title: copy.subject,
    preheader: `${copy.intro} (${deviceName || "Unknown Device"})`,
    categoryBadge: "Security Alert",
    badgeTone: isCritical ? "danger" : "warning",
    heading: copy.heading,
    bodyHtml,
  });

  return { subject: copy.subject, html };
};

module.exports = securityAlertTemplate;
