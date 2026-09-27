/**
 * Generates an HTML email template for scheduled account deletion with a grace period.
 *
 * @param {Object} payload - The account deletion details.
 * @param {string|Date} payload.deletionExpiresAt - The expiration date of the grace period.
 * @param {string} [payload.reason] - The optional reason provided for deletion.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const accountDeletionTemplate = ({ deletionExpiresAt, reason }) => {
  const subject = "SAMVOX Account Deletion Scheduled";

  const formattedExpiration = deletionExpiresAt
    ? new Date(deletionExpiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "30 days from now";

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Account Deletion Scheduled</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Your SAMVOX account has been scheduled for permanent deletion. You have entered a 30-day grace period.
      </p>
      
      <div style="background-color: #fef2f2; border: 1px solid #fee2e2; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; color: #991b1b; font-size: 15px;"><strong>Permanent Deletion Date:</strong> ${formattedExpiration}</p>
        ${
          reason
            ? `<p style="margin: 0; color: #7f1d1d; font-size: 14px;"><strong>Reason Provided:</strong> ${reason}</p>`
            : ""
        }
      </div>

      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        If you changed your mind, you can cancel this request at any time before the expiration date by simply logging back into your SAMVOX account.
      </p>

      <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
        After <strong>${formattedExpiration}</strong>, your account, messages, media, and profile data will be permanently wiped from our systems and cannot be recovered.
      </p>
      
      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL || "#"}/login" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Log In to Cancel Deletion</a>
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

module.exports = accountDeletionTemplate;