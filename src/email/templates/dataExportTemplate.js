/**
 * Generates an HTML email template notifying a user that their account data archive is ready to download.
 *
 * @param {Object} payload - The data payload for the template.
 * @param {string} payload.downloadUrl - The secure, pre-signed URL to download the exported archive.
 * @returns {Object} An object containing the compiled `subject` and `html` strings.
 */
const dataExportTemplate = ({ downloadUrl }) => {
  const subject = "SAMVOX: Your Data Export is Ready";

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 40px 0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
    <div style="padding: 40px;">
      <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0;">Your Account Data Archive Is Ready</h2>
      <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
        You recently requested an export of your personal data and account activity from SAMVOX. Your archive has been packaged and is ready for download.
      </p>
      
      <div style="background-color: #f3f4f6; border: 1px solid #e5e7eb; padding: 20px; border-radius: 6px; margin: 24px 0;">
        <p style="margin: 0; color: #374151; font-size: 14px; line-height: 1.5;">
          <strong>Security Notice:</strong> This download link contains sensitive personal records and will expire automatically for your protection. Please store this archive in a secure location.
        </p>
      </div>

      <div style="margin: 32px 0; text-align: center;">
        <a href="${downloadUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">Download Data Archive (.zip)</a>
      </div>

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