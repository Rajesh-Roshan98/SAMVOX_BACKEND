/**
 * Generates an HTML welcome email template for newly registered users.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.name - The name of the newly registered user.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const welcomeTemplate = ({ name }) => {
  const subject = `Welcome to SAMVOX, ${name}!`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h1 style="color: #111827; font-size: 24px; font-weight: 600; margin-top: 0;">Welcome, ${name}!</h1>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We are thrilled to have you on board. Your account has been successfully created, and you are ready to start connecting with your team on SAMVOX.
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        If you have any questions or need assistance setting up your profile, our support team is always here to help.
      </p>
      <div style="margin-top: 32px;">
        <a href="${process.env.CLIENT_URL}/login" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Log In to Your Account</a>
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

module.exports = welcomeTemplate;