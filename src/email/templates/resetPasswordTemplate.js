const { FONT_SANS, FONT_MONO, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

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
  const safeOtp = escapeHtml(otp);
  const safeResetLink = escapeHtml(resetLink);

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      We received a request to reset the password for your SAMVOX account. Click the button below or enter the verification code on the password reset page to continue.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 24px 0;">
      <tr>
        <td align="center" style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 22px 16px;">
          <div style="font-family: ${FONT_SANS}; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; margin-bottom: 8px;">
            Verification OTP
          </div>
          <div class="otp-code" style="font-family: ${FONT_MONO}; font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #0d9488; line-height: 1.2; word-break: break-all;">
            ${safeOtp}
          </div>
        </td>
      </tr>
    </table>

    ${renderButton({ href: resetLink, label: "Reset Password", variant: "teal" })}

    <p style="margin: 22px 0 8px 0; font-family: ${FONT_SANS}; font-size: 12px; line-height: 1.5; color: #64748b; text-align: center;">
      If the button doesn&apos;t work, copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 22px 0; font-family: ${FONT_MONO}; font-size: 12px; line-height: 1.5; color: #0d9488; word-break: break-all; text-align: center;">
      ${safeResetLink}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 8px; padding: 14px 16px;">
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #92400e;">
            <strong>Didn&apos;t request a password reset?</strong> You can safely ignore this email. Your current password will remain unchanged.
          </p>
        </td>
      </tr>
    </table>`;

  const html = renderEmailLayout({
    title: subject,
    preheader: "Use your verification code or secure link to reset your SAMVOX password.",
    categoryBadge: "Password Recovery",
    badgeTone: "indigo",
    heading: "Reset Your Password",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = resetPasswordTemplate;
