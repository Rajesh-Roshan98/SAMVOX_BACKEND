/**
 * Generates an HTML email template for sending One-Time Passwords (OTPs).
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string|number} payload.otp - The verification code to display (e.g. 6 digits).
 * @param {string} [payload.purpose="verify your account"] - Context/reason for the OTP (e.g. "PASSWORD_RESET" or descriptive text).
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const otpTemplate = ({ otp, purpose = "verify your account" }) => {
  // Normalize purpose string and determine context-specific subject/text
  const isPasswordReset =
    typeof purpose === "string" &&
    (purpose.toUpperCase() === "PASSWORD_RESET" || purpose.toLowerCase().includes("password"));

  const subject = isPasswordReset
    ? "Your Password Reset OTP - SAMVOX"
    : "Your Verification Code - SAMVOX";

  const actionText = isPasswordReset
    ? "reset your password"
    : purpose;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0; text-align: center;">Authentication Code</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6; text-align: center;">
        Please use the verification code below to ${actionText}. This code is valid for 10 minutes.
      </p>
      <div style="background-color: #f3f4f6; padding: 24px; text-align: center; border-radius: 6px; margin: 32px 0;">
        <span style="font-size: 32px; font-weight: 700; color: #111827; letter-spacing: 4px;">${otp}</span>
      </div>
      <p style="color: #6b7280; font-size: 14px; text-align: center; margin: 0;">
        If you did not request this code, please ignore this email or contact support.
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

module.exports = otpTemplate;