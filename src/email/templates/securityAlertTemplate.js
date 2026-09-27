/**
 * Generates an HTML email template for new login and account security alerts.
 *
 * @param {Object} payload - Security alert details.
 * @param {string} [payload.action="SECURITY_ALERT"] - Type of alert triggered.
 * @param {string} [payload.deviceName="Unknown Device"] - Device or browser info.
 * @param {string} [payload.ipAddress="Unknown IP"] - Originating IP address.
 * @param {string} [payload.location="Unknown Location"] - Geographical origin.
 * @param {string|number|Date} [payload.timestamp] - When the event occurred.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const securityAlertTemplate = ({
  action = "SECURITY_ALERT",
  deviceName,
  ipAddress,
  location,
  timestamp,
}) => {
  const subject = "SAMVOX Security Alert: New Login Detected";

  const formattedTime = timestamp
    ? new Date(timestamp).toUTCString()
    : new Date().toUTCString();

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Security Alert: New Sign-In</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We noticed activity on your SAMVOX account matching event type <strong>${action}</strong>. Here are the sign-in details:
      </p>
      
      <div style="background-color: #f3f4f6; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 15px;"><strong>Device:</strong> ${deviceName || "Unknown Device"}</p>
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 15px;"><strong>IP Address:</strong> ${ipAddress || "Unknown IP"}</p>
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 15px;"><strong>Location:</strong> ${location || "Unknown Location"}</p>
        <p style="margin: 0; color: #374151; font-size: 15px;"><strong>Time:</strong> ${formattedTime}</p>
      </div>

      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        If this was you, no further action is required. If you did <strong>not</strong> authorize this action, please lock down your account immediately.
      </p>
      
      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL || "#"}/settings/security" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Secure My Account</a>
      </div>
    </div>
    <div style="background-color: #f3f4f6; padding: 20px 40px; text-align: center;">
      <p style="color: #6b7280; font-size: 14px; margin: 0;">&copy; ${new Date().getFullYear()} SAMVOX &mdash; Where Conversations Connect. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;

  return { subject, html };
};

module.exports = securityAlertTemplate;