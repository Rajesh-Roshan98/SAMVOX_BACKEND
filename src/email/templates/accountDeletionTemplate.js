const { FONT_SANS, getClientBaseUrl, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template for scheduled account deletion with a grace period.
 *
 * @param {Object} payload - The account deletion details.
 * @param {string|Date} payload.deletionExpiresAt - The expiration date of the grace period.
 * @param {string} [payload.reason] - The optional reason provided for deletion.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const accountDeletionTemplate = ({ deletionExpiresAt, reason }) => {
  const subject = "SAMVOX Account Deletion Scheduled";
  const clientBaseUrl = getClientBaseUrl();

  const formattedExpiration = deletionExpiresAt
    ? new Date(deletionExpiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "30 days from now";

  const safeExpiration = escapeHtml(formattedExpiration);
  const safeReason = reason ? escapeHtml(reason) : "";

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Your SAMVOX account has been scheduled for permanent deletion and is now in a <strong style="color: #0f172a;">30-day grace period</strong>.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #fee2e2; border: 1px solid #fecaca; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0 0 ${safeReason ? "8px" : "0"} 0; font-family: ${FONT_SANS}; font-size: 14px; color: #991b1b;">
            <strong>Permanent Deletion Date:</strong> ${safeExpiration}
          </p>
          ${
            safeReason
              ? `<p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; color: #7f1d1d;">
                  <strong>Reason Provided:</strong> ${safeReason}
                </p>`
              : ""
          }
        </td>
      </tr>
    </table>

    <p style="margin: 0 0 14px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      If you change your mind, you can cancel this request anytime before <strong style="color: #0f172a;">${safeExpiration}</strong> by signing back into your SAMVOX account.
    </p>
    <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.6; color: #64748b;">
      After ${safeExpiration}, your profile, messages, and media will be permanently deleted and cannot be recovered.
    </p>

    ${renderButton({ href: `${clientBaseUrl}/login`, label: "Log In to Cancel Deletion", variant: "teal" })}`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `Your SAMVOX account is scheduled for deletion on ${formattedExpiration}. Log in before then to cancel.`,
    categoryBadge: "Account Status",
    badgeTone: "danger",
    heading: "Account Deletion Scheduled",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = accountDeletionTemplate;
