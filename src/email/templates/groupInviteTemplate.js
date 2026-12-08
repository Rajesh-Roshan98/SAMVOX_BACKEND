const { FONT_SANS, FONT_MONO, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template for inviting external users to a group.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.inviterName - The name of the user sending the invite.
 * @param {string} payload.groupName - The name of the group/chat they are being invited to.
 * @param {string} payload.inviteLink - The unique registration or join link.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const groupInviteTemplate = ({ inviterName, groupName, inviteLink }) => {
  const subject = `${inviterName} invited you to join ${groupName} on SAMVOX`;
  const safeInviter = escapeHtml(inviterName);
  const safeGroup = escapeHtml(groupName);
  const safeLink = escapeHtml(inviteLink);

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      <strong style="color: #0f172a;">${safeInviter}</strong> invited you to join the group <strong style="color: #0f172a;">&ldquo;${safeGroup}&rdquo;</strong> on SAMVOX.
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Sign in or create a free SAMVOX account to join the conversation, share files, and collaborate in real time.
    </p>

    ${renderButton({ href: inviteLink, label: `Join ${groupName}`, variant: "teal" })}

    <p style="margin: 22px 0 8px 0; font-family: ${FONT_SANS}; font-size: 12px; line-height: 1.5; color: #64748b; text-align: center;">
      If the button doesn&apos;t work, copy and paste this invite link:
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_MONO}; font-size: 12px; line-height: 1.5; color: #0d9488; word-break: break-all; text-align: center;">
      ${safeLink}
    </p>

    <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #64748b; text-align: center;">
      If you don&apos;t recognize ${safeInviter}, you can safely ignore this email.
    </p>`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `${inviterName} invited you to join ${groupName} on SAMVOX.`,
    categoryBadge: "Group Invitation",
    badgeTone: "indigo",
    heading: `Join "${groupName}" on SAMVOX`,
    bodyHtml,
  });

  return { subject, html };
};

module.exports = groupInviteTemplate;
