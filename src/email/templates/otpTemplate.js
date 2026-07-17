/**
 * Generates an HTML email template for sending One-Time Passwords (OTPs).
 *
 * @param {string|number} otp - The verification code to display (usually 6 digits).
 * @param {string} [purpose="verify your account"] - The context/reason for the OTP (Defaults to "verify your account").
 * @returns {string} The fully compiled HTML string ready to be sent via Nodemailer.
 */
const otpTemplate = (otp, purpose = "verify your account") => `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0; text-align: center;">Authentication Code</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6; text-align: center;">
        Please use the verification code below to ${purpose}. This code is valid for 10 minutes.
      </p>
      <div style="background-color: #f3f4f6; padding: 24px; text-align: center; border-radius: 6px; margin: 32px 0;">
        <span style="font-size: 32px; font-weight: 700; color: #111827; letter-spacing: 4px;">${otp}</span>
      </div>
      <p style="color: #6b7280; font-size: 14px; text-align: center; margin: 0;">
        If you did not request this code, please ignore this email or contact support.
      </p>
    </div>
  </div>
</body>
</html>
`;

module.exports = otpTemplate;