/**
 * Generates an HTML email template notifying a user that their account data archive is ready to download.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.downloadUrl - The secure, pre-signed URL to download the exported archive.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const dataExportTemplate = ({ name = "SAMVOX User", format = "json", fileName, downloadUrl }) => {
  const subject = "SAMVOX: Your Data Export is Ready";
  const upperFormat = String(format || "json").toUpperCase();

  const actionBlock = downloadUrl
    ? `<div style="margin: 32px 0; text-align: center;">
        <a href="${downloadUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Download Data Archive (${upperFormat})</a>
      </div>`
    : `<div style="background-color: #eff6ff; border: 1px solid #bfdbfe; padding: 16px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0; color: #1e40af; font-size: 14px; line-height: 1.5;">
          <strong>Attached File:</strong> <code>${fileName || `samvox-data-export.${format}`}</code> (${upperFormat} format) is attached directly to this email.
        </p>
      </div>`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Hi ${name}, Your Account Data Export Is Ready</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        You recently requested a GDPR export of your personal profile, workspace settings, active sessions, groups, and messages from SAMVOX.
      </p>
      
      <div style="background-color: #f3f4f6; border: 1px solid #e5e7eb; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0; color: #374151; font-size: 14px; line-height: 1.5;">
          <strong>Security Notice:</strong> This archive contains sensitive personal records (excluding passwords and secret tokens). Please store it in a secure location.
        </p>
      </div>

      ${actionBlock}

      <p style="color: #6b7280; font-size: 14px; margin: 0;">
        If you did not initiate this export request, please contact our security support team immediately to safeguard your account.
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

module.exports = dataExportTemplate;