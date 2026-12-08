const { FONT_SANS, FONT_MONO, escapeHtml, renderButton, renderEmailLayout } = require("./emailLayout");

/**
 * Generates an HTML email template notifying a user that their account data archive is ready to download.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} [payload.name="SAMVOX User"] - Recipient display name.
 * @param {string} [payload.format="json"] - Export file format ("json" or "html").
 * @param {string} [payload.fileName] - Attachment filename fallback.
 * @param {string} [payload.downloadUrl] - Secure URL to download the exported archive.
 * @param {number} [payload.expiresInHours=24] - Link validity window in hours before automatic purge.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const dataExportTemplate = ({
  name = "SAMVOX User",
  format = "json",
  fileName,
  downloadUrl,
  expiresInHours = 24,
}) => {
  const subject = "SAMVOX: Your Data Export is Ready";
  const upperFormat = String(format || "json").toUpperCase();
  const safeName = escapeHtml(name || "SAMVOX User");
  const safeFileName = escapeHtml(fileName || `samvox-data-export.${format}`);
  const validityHours = Number(expiresInHours) > 0 ? Number(expiresInHours) : 24;

  const actionBlock = downloadUrl
    ? `${renderButton({ href: downloadUrl, label: `Download Data Archive (${upperFormat})`, variant: "teal" })}
       <p style="margin: 18px 0 8px 0; font-family: ${FONT_SANS}; font-size: 12px; line-height: 1.5; color: #64748b; text-align: center;">
         If the button doesn&apos;t work, copy and paste this download link:
       </p>
       <p style="margin: 0 0 18px 0; font-family: ${FONT_MONO}; font-size: 12px; line-height: 1.5; color: #0d9488; word-break: break-all; text-align: center;">
         ${escapeHtml(downloadUrl)}
       </p>
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px 0;">
         <tr>
           <td style="background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 8px; padding: 14px 16px;">
             <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #92400e;">
               <strong>Link Validity:</strong> For your privacy, this download link stays active for <strong>${validityHours} hours</strong>, after which the archive is automatically deleted from our servers.
             </p>
           </td>
         </tr>
       </table>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0;">
         <tr>
           <td style="background-color: #e0f2fe; border: 1px solid #bae6fd; border-radius: 8px; padding: 14px 16px;">
             <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 14px; line-height: 1.5; color: #075985;">
               <strong>Attached File:</strong> <span style="font-family: ${FONT_MONO};">${safeFileName}</span> (${escapeHtml(upperFormat)} format) is attached directly to this email.
             </p>
           </td>
         </tr>
       </table>`;

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Hi <strong style="color: #0f172a;">${safeName}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; font-family: ${FONT_SANS}; font-size: 15px; line-height: 1.6; color: #475569;">
      Your requested GDPR data export (<strong style="color: #0f172a;">${escapeHtml(upperFormat)}</strong>) containing your profile, settings, active sessions, groups, and message history is ready.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin: 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #475569;">
            <strong style="color: #0f172a;">Security Notice:</strong> This archive contains personal account records (excluding passwords and secret tokens). Please store it in a secure location.
          </p>
        </td>
      </tr>
    </table>

    ${actionBlock}

    <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 13px; line-height: 1.5; color: #64748b;">
      If you did not request this export, please change your password immediately and review your active sessions.
    </p>`;

  const html = renderEmailLayout({
    title: subject,
    preheader: `Your SAMVOX data export (${upperFormat}) is ready.`,
    categoryBadge: "Data Export",
    badgeTone: "teal",
    heading: "Your Account Data Export Is Ready",
    bodyHtml,
  });

  return { subject, html };
};

module.exports = dataExportTemplate;
