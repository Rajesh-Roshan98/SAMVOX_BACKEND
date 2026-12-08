const { FONT_SANS, FONT_MONO, escapeHtml, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template for sending One-Time Passwords (OTPs).
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string|number} payload.otp - The verification code to display (e.g. 6 digits).
 * @param {string} [payload.purpose="verify your account"] - Context/reason for the OTP (e.g. "PASSWORD_RESET" or descriptive text).
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const otpTemplate = ({ otp, purpose = "verify your account" }) => {
  const isPasswordReset =
    typeof purpose === "string" &&
    (purpose.toUpperCase() === "PASSWORD_RESET" || purpose.toLowerCase().includes("password"));

  const subject = isPasswordReset
    ? "Your Password Reset OTP - SAMVOX"
    : "Your Verification Code - SAMVOX";

  const actionText = isPasswordReset ? "reset your password" : purpose;
  const safeOtp = escapeHtml(otp);
  const safeActionText = escapeHtml(actionText);

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Use the one-time verification code below to ${safeActionText}. For your security, this code will expire in <strong style="color: #0f172a;">10 minutes</strong>.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 24px 0;">
      <tr>
        <td align="center" style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px 16px;">
          <div style="font-family: ${FONT_SANS}; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; margin-bottom: 10px;">
            Verification Code
          </div>
          <div class="otp-code" style="font-family: ${FONT_MONO}; font-size: 34px; font-weight: 700; letter-spacing: 6px; color: #0d9488; line-height: 1.2; word-break: break-all;">
            ${safeOtp}
          </div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0 0 0;">
      <tr>
        <td style="background-color: #f1f5f9; border-left: 3px solid #0d9488; border-radius: 6px; padding: 14px 16px;">
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #475569;">
            <strong style="color: #0f172a;">Didn&apos;t request this code?</strong> You can safely ignore this email. Never share this code with anyone, including SAMVOX support.
          </p>
        </td>
      </tr>
    </table>`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `Your SAMVOX verification code is ${otp}. Valid for 10 minutes.`,
    categoryBadge: isPasswordReset ? "Password Recovery" : "Verification",
    badgeTone: "teal",
    heading: isPasswordReset ? "Password Reset Verification Code" : "Verify Your Identity",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = otpTemplate;
