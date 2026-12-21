const { FONT_SANS, getClientBaseUrl, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML welcome email template for newly registered users.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.name - The name of the newly registered user.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const welcomeTemplate = ({ name, authProvider = "local", isOAuth = false }) => {
  const subject = `Welcome to SAMVOX, ${name}!`;
  const clientBaseUrl = getClientBaseUrl();
  const safeName = escapeHtml(name || "there");
  const isOAuthSignup = Boolean(isOAuth || (authProvider && authProvider !== "local"));
  const stepOneHtml = isOAuthSignup
    ? `<strong style="color: #0d9488;">1. Review your profile:</strong> Your name and photo are already imported—update them anytime.`
    : `<strong style="color: #0d9488;">1. Complete your profile:</strong> Add a display name and avatar so contacts recognize you.`;

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Hi <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Your SAMVOX account is ready. You can now start direct conversations, collaborate in group channels, share media, and manage your active devices from one place.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 18px 20px;">
          <div style="font-family: ${FONT_SANS}; font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 10px;">
            Getting started on SAMVOX
          </div>
          <p style="margin: 0 0 8px 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #475569;">
            ${stepOneHtml}
          </p>
          <p style="margin: 0 0 8px 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #475569;">
            <strong style="color: #0d9488;">2. Start a conversation:</strong> Search for friends or create a group chat.
          </p>
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #475569;">
            <strong style="color: #0d9488;">3. Review your security:</strong> Enable Two-Factor Authentication anytime in Settings.
          </p>
        </td>
      </tr>
    </table>

    ${renderButton({ href: `${clientBaseUrl}/login`, label: "Open SAMVOX", variant: "teal" })}`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `Welcome to SAMVOX, ${name}! Your account is active and ready.`,
    categoryBadge: "Welcome",
    badgeTone: "teal",
    heading: `Welcome to SAMVOX, ${name || "there"}!`,
    bodyHtml,
  });

  return { subject, html };
};

module.exports = welcomeTemplate;
