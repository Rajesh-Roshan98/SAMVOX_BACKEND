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

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">You've been invited!</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        <strong>${inviterName}</strong> has invited you to join the group <strong>"${groupName}"</strong> on SAMVOX.
      </p>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        SAMVOX is a real-time communication platform built for seamless team collaboration. Create an account or sign in to join the conversation and connect with your team instantly.
      </p>
      
      <div style="margin-top: 32px; text-align: center;">
        <a href="${inviteLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 32px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block; font-size: 16px;">Join ${groupName}</a>
      </div>
      
      <p style="color: #9ca3af; font-size: 14px; text-align: center; margin-top: 32px;">
        If you don't know ${inviterName}, you can safely ignore this email.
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

module.exports = groupInviteTemplate;