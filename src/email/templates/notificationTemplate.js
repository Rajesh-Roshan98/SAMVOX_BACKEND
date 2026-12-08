const { FONT_SANS, getClientBaseUrl, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template for periodic unread message and activity digests.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.name - The recipient's display name.
 * @param {number|string} payload.count - Total number of unread notifications/messages.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const notificationTemplate = ({ name, count }) => {
  const numericCount = Number(count) || 0;
  const clientBaseUrl = getClientBaseUrl();
  const itemLabel = numericCount === 1 ? "notification" : "notifications";
  const subject = `You have ${numericCount} unread ${itemLabel} on SAMVOX`;
  const safeName = escapeHtml(name || "there");

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Hi <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Here is a quick summary of what you missed on SAMVOX while you were away:
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0d9488; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 20px 22px;">
          <div style="font-family: ${FONT_SANS}; font-size: 30px; font-weight: 700; color: #0d9488; line-height: 1.1;">
            ${numericCount}
          </div>
          <p style="margin: 6px 0 0 0; font-family: ${FONT_SANS}; font-size: 14px; color: #475569;">
            Unread ${escapeHtml(itemLabel)} waiting in your direct chats and group channels.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Sign in to catch up on your messages and mentions.
    </p>

    ${renderButton({ href: `${clientBaseUrl}/chat`, label: "View Messages", variant: "teal" })}

    <p style="margin: 22px 0 0 0; font-family: ${FONT_SANS}; font-size: 12px; line-height: 1.5; color: #94a3b8; text-align: center;">
      You can adjust email digest preferences anytime in Settings &rarr; Notifications.
    </p>`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `You have ${numericCount} unread ${itemLabel} waiting on SAMVOX.`,
    categoryBadge: "Activity Digest",
    badgeTone: "teal",
    heading: "Unread Activity Digest",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = notificationTemplate;
