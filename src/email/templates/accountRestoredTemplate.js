const { FONT_SANS, getClientBaseUrl, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template confirming account restoration and cancellation of scheduled deletion.
 *
 * @param {Object} [payload={}] - The optional data payload for the template.
 * @param {string} [payload.name="there"] - The name of the user whose account was restored.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const accountRestoredTemplate = ({ name = "there" } = {}) => {
  const subject = "SAMVOX Account Fully Restored";
  const clientBaseUrl = getClientBaseUrl();
  const safeName = escapeHtml(name || "there");

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Hi <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Your scheduled account deletion request has been <strong style="color: #0f172a;">cancelled</strong>, and your SAMVOX account is fully active again.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #d1fae5; border: 1px solid #a7f3d0; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 14px; font-weight: 500; line-height: 1.5; color: #065f46;">
            All of your conversations, contacts, messages, media, and preferences remain intact.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      You can continue using SAMVOX across all of your connected devices.
    </p>

    ${renderButton({ href: `${clientBaseUrl}/chat`, label: "Open SAMVOX Chat", variant: "teal" })}`;

  const html = renderEmailLayout({
    title: subject,
    preheader: "Your SAMVOX account deletion was cancelled and your account is restored.",
    categoryBadge: "Account Restored",
    badgeTone: "success",
    heading: "Welcome Back to SAMVOX",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = accountRestoredTemplate;
