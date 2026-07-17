/**
 * Generates an HTML email confirming account deletion and data removal.
 *
 * @param {string} firstName - The first name of the user who deleted their account.
 * @returns {string} The fully compiled HTML string ready to be sent.
 */
const goodbyeTemplate = (firstName) => `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Account Successfully Deleted</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        Hi ${firstName},
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We're confirming that your SAMVOX account has been successfully deleted. Per our privacy policy and data compliance regulations, all of your personal data, messages, and uploaded media have been permanently removed from our servers.
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We're sorry to see you go! If you ever need to use SAMVOX again in the future, you are always welcome back.
      </p>
      
      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL}" style="background-color: #f3f4f6; color: #374151; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block; border: 1px solid #e5e7eb;">Return to SAMVOX</a>
      </div>
    </div>
  </div>
</body>
</html>
`;

module.exports = goodbyeTemplate;