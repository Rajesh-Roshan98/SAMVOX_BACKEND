/**
 * Generates an HTML email template for password reset requests.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string|number} payload.otp - The one-time password code for verification.
 * @param {string} payload.resetLink - The secure URL link for the user to reset their password.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const resetPasswordTemplate = ({ otp, resetLink }) => {
  const subject = "Reset Your SAMVOX Password";

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Password Reset Request</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        We received a request to reset the password associated with your SAMVOX account. You can use the OTP code below or click the direct reset button to proceed.
      </p>
      
      <div style="background-color: #f3f4f6; padding: 20px; text-align: center; border-radius: 6px; margin: 24px 0;">
        <p style="color: #4b5563; font-size: 14px; margin: 0 0 8px 0;">Your Verification OTP</p>
        <span style="font-size: 28px; font-weight: 700; color: #111827; letter-spacing: 4px;">${otp}</span>
      </div>

      <div style="margin: 32px 0; text-align: center;">
        <a href="${resetLink}" style="background-color: #111827; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Reset Password</a>
      </div>

      <p style="color: #6b7280; font-size: 14px; margin: 0;">
        If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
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

module.exports = resetPasswordTemplate;