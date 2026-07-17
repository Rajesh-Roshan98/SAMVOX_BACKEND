/**
 * Generates an HTML email template for password reset requests.
 *
 * @param {string} resetLink - The secure URL link for the user to reset their password.
 * @returns {string} The fully compiled HTML string ready to be sent via Nodemailer.
 */
const resetPasswordTemplate = (resetLink) => `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Password Reset Request</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We received a request to reset the password associated with your account. You can reset your password by clicking the button below.
      </p>
      <div style="margin-top: 32px; margin-bottom: 32px;">
        <a href="${resetLink}" style="background-color: #111827; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Reset Password</a>
      </div>
      <p style="color: #6b7280; font-size: 14px; margin: 0;">
        If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
      </p>
    </div>
  </div>
</body>
</html>
`;

module.exports = resetPasswordTemplate;