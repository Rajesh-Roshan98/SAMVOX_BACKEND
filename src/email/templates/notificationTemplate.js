/**
 * Generates an HTML email template for general notifications (e.g., unread message digests).
 *
 * @param {string} title - The header title of the notification email.
 * @param {string} message - The main body text/content of the notification.
 * @param {string} [actionText="View Dashboard"] - The text displayed on the call-to-action button (Defaults to "View Dashboard").
 * @param {string} [actionLink=process.env.CLIENT_URL] - The URL the button redirects to (Defaults to the frontend client URL).
 * @returns {string} The fully compiled HTML string ready to be sent via Nodemailer.
 */
const notificationTemplate = (
  title,
  message,
  actionText = "View Dashboard",
  actionLink = process.env.CLIENT_URL,
) => `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <div style="border-bottom: 1px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 24px;">
        <h2 style="color: #111827; font-size: 18px; font-weight: 600; margin: 0;">SAMVOX | ${title}</h2>      
      </div>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        ${message}
      </p>
      <div style="margin-top: 32px;">
        <a href="${actionLink}" style="background-color: #2563eb; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block; font-size: 14px;">${actionText}</a>
      </div>
    </div>
  </div>
</body>
</html>
`;

module.exports = notificationTemplate;
