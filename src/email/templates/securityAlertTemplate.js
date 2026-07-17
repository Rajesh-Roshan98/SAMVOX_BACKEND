/**
 * Generates an HTML email template for new login security alerts.
 *
 * @param {string} firstName - The first name of the user.
 * @param {Object} deviceData - Information about the login.
 * @param {string} deviceData.device - The browser/OS used (e.g., "Chrome on macOS").
 * @param {string} deviceData.location - The approximate location (e.g., "Bhubaneswar, India").
 * @param {string} deviceData.time - The timestamp of the login.
 * @returns {string} The fully compiled HTML string ready to be sent.
 */
const newLoginTemplate = (firstName, deviceData) => `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Security Alert: New Login</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Hi ${firstName},
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We noticed a new login to your SAMVOX account from a device or location we don't recognize. Here are the details:
      </p>
      
      <div style="background-color: #f3f4f6; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 15px;"><strong>Device:</strong> ${deviceData.device || 'Unknown Device'}</p>
        <p style="margin: 0 0 8px 0; color: #374151; font-size: 15px;"><strong>Location:</strong> ${deviceData.location || 'Unknown Location'}</p>
        <p style="margin: 0; color: #374151; font-size: 15px;"><strong>Time:</strong> ${deviceData.time || 'Unknown Time'}</p>
      </div>

      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        If this was you, no further action is required. If you did <strong>not</strong> authorize this login, please secure your account immediately.
      </p>
      
      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL}/settings/security" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Secure My Account</a>
      </div>
    </div>
  </div>
</body>
</html>
`;

module.exports = newLoginTemplate;