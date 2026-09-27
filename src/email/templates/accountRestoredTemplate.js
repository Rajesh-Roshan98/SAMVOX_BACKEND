/**
 * Generates an HTML email template confirming account restoration and cancellation of scheduled deletion.
 *
 * @param {Object} [payload={}] - The optional data payload for the template.
 * @param {string} [payload.name="there"] - The name of the user whose account was restored.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const accountRestoredTemplate = ({ name = "there" } = {}) => {
  const subject = "SAMVOX Account Fully Restored";

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Welcome Back to SAMVOX!</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Hi ${name},
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We're pleased to confirm that your account deletion request has been officially <strong>cancelled</strong>. Your account status is fully restored.
      </p>

      <div style="background-color: #ecfdf5; border: 1px solid #d1fae5; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0; color: #065f46; font-size: 15px; font-weight: 500;">
          All your chats, contacts, messages, and settings remain completely intact and active.
        </p>
      </div>

      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        You can continue using SAMVOX as usual across all your connected devices.
      </p>

      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL || "#"}/dashboard" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Open SAMVOX Dashboard</a>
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

module.exports = accountRestoredTemplate;