/**
 * Generates an HTML email template for periodic unread message and activity digests.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.name - The recipient's display name.
 * @param {number|string} payload.count - Total number of unread notifications/messages.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const notificationTemplate = ({ name, count }) => {
  const numericCount = Number(count) || 0;
  const itemLabel = numericCount === 1 ? "notification" : "notifications";
  const subject = `You have ${numericCount} unread ${itemLabel} on SAMVOX`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Unread Activity Digest</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Hi ${name},
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Here is a quick summary of the updates you missed while you were away:
      </p>
      
      <div style="background-color: #f3f4f6; border-left: 4px solid #2563eb; padding: 20px; border-radius: 4px; margin: 24px 0;">
        <span style="font-size: 28px; font-weight: 700; color: #111827;">${numericCount}</span>
        <p style="margin: 4px 0 0 0; color: #4b5563; font-size: 15px;">
          Unread ${itemLabel} waiting in your inbox and channels.
        </p>
      </div>

      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Log back in to review your direct messages, group mentions, and collaborate with your team.
      </p>
      
      <div style="margin-top: 32px; text-align: center;">
        <a href="${process.env.CLIENT_URL || "#"}/dashboard" style="background-color: #2563eb; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">View Notifications</a>
      </div>
      
      <p style="color: #9ca3af; font-size: 13px; text-align: center; margin-top: 32px;">
        You can customize digest frequency anytime in your account notification settings.
      </p>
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

module.exports = notificationTemplate;