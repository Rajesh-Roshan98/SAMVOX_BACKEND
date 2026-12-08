const envConfig = require("../../config/envConfig");
const SanitizeData = require("../../utils/sanitizeData");

/**
 * Resolves a single frontend origin from CLIENT_URL (supports comma-separated lists).
 * @returns {string}
 */
const getClientBaseUrl = () => {
  const urls = String(envConfig.clientUrl || "http://localhost:5173")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return envConfig.isProduction
    ? urls.find((u) => u.startsWith("https://")) || urls[0]
    : urls.find((u) => u.includes("localhost")) || urls[0];
};

const escapeHtml = (value) => SanitizeData.escapeHtml(value == null ? "" : String(value));

const FONT_SANS =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO =
  "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, 'Courier New', monospace";

/**
 * Renders a primary CTA button using an email-client-safe table wrapper.
 * @param {Object} options
 * @param {string} options.href
 * @param {string} options.label
 * @param {"teal"|"danger"|"dark"} [options.variant="teal"]
 * @returns {string}
 */
const renderButton = ({ href, label, variant = "teal" }) => {
  const bg =
    variant === "danger"
      ? "#dc2626"
      : variant === "dark"
      ? "#0f172a"
      : "#0d9488";
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);

  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 28px auto 0 auto;">
      <tr>
        <td align="center" bgcolor="${bg}" style="border-radius: 8px;">
          <a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 28px; font-family: ${FONT_SANS}; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px; background-color: ${bg}; mso-padding-alt: 0;">
            ${safeLabel}
          </a>
        </td>
      </tr>
    </table>`;
};

/**
 * Renders the shared SAMVOX transactional email shell.
 * Table-based layout for Gmail, Outlook, Apple Mail, and Yahoo compatibility.
 * @param {Object} options
 * @param {string} options.title - Document title
 * @param {string} options.preheader - Hidden inbox preview snippet
 * @param {string} [options.categoryBadge] - Optional category pill above heading
 * @param {"teal"|"indigo"|"warning"|"danger"|"success"} [options.badgeTone="teal"]
 * @param {string} options.heading - Main email heading (already escaped or plain text)
 * @param {string} options.bodyHtml - Inner body HTML
 * @param {string} [options.footerNote] - Optional contextual footer line
 * @returns {string}
 */
const renderEmailLayout = ({
  title,
  preheader,
  categoryBadge,
  badgeTone = "teal",
  heading,
  bodyHtml,
  footerNote = "This is an automated message from SAMVOX. Please do not reply directly to this email.",
}) => {
  const badgeStyles = {
    teal: { bg: "#ccfbf1", text: "#0f766e", border: "#99f6e4" },
    indigo: { bg: "#e0e7ff", text: "#4338ca", border: "#c7d2fe" },
    warning: { bg: "#fef3c7", text: "#b45309", border: "#fde68a" },
    danger: { bg: "#fee2e2", text: "#b91c1c", border: "#fecaca" },
    success: { bg: "#d1fae5", text: "#047857", border: "#a7f3d0" },
  };
  const tone = badgeStyles[badgeTone] || badgeStyles.teal;
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(title)}</title>
  <style type="text/css">
    @media only screen and (max-width: 620px) {
      .email-wrapper { padding: 16px 10px !important; }
      .email-card-body { padding: 24px 20px !important; }
      .email-header { padding: 20px 20px !important; }
      .email-footer { padding: 18px 20px !important; }
      .otp-code { font-size: 26px !important; letter-spacing: 4px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: ${FONT_SANS}; color: #0f172a; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <!-- Inbox Preview Preheader -->
  <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all; font-size: 1px; line-height: 1px; color: #f8fafc;">
    ${escapeHtml(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc;">
    <tr>
      <td align="center" class="email-wrapper" style="padding: 36px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
          <!-- Top Brand Accent Bar -->
          <tr>
            <td height="4" style="background-color: #0d9488; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- SAMVOX Brand Header -->
          <tr>
            <td class="email-header" style="padding: 24px 36px 20px 36px; border-bottom: 1px solid #f1f5f9;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle" width="36" height="36" align="center" bgcolor="#0d9488" style="width: 36px; height: 36px; border-radius: 10px; background-color: #0d9488; color: #ffffff; font-family: ${FONT_SANS}; font-size: 18px; font-weight: 700; line-height: 36px; text-align: center;">
                    S
                  </td>
                  <td valign="middle" style="padding-left: 12px;">
                    <div style="font-family: ${FONT_SANS}; font-size: 16px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; line-height: 1.2;">SAMVOX</div>
                    <div style="font-family: ${FONT_SANS}; font-size: 11px; font-weight: 500; color: #64748b; line-height: 1.3;">Where Conversations Connect</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td class="email-card-body" style="padding: 32px 36px 36px 36px;">
              ${
                categoryBadge
                  ? `<div style="margin-bottom: 14px;">
                      <span style="display: inline-block; padding: 4px 10px; font-family: ${FONT_SANS}; font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: ${tone.text}; background-color: ${tone.bg}; border: 1px solid ${tone.border}; border-radius: 9999px;">
                        ${escapeHtml(categoryBadge)}
                      </span>
                    </div>`
                  : ""
              }
              <h1 style="margin: 0 0 16px 0; font-family: ${FONT_SANS}; font-size: 22px; font-weight: 700; line-height: 1.3; color: #0f172a;">
                ${escapeHtml(heading)}
              </h1>
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-footer" style="background-color: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 22px 36px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-family: ${FONT_SANS}; font-size: 12px; line-height: 1.5; color: #64748b;">
                ${escapeHtml(footerNote)}
              </p>
              <p style="margin: 0; font-family: ${FONT_SANS}; font-size: 12px; color: #94a3b8;">
                &copy; ${year} SAMVOX &mdash; Where Conversations Connect.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

module.exports = {
  FONT_SANS,
  FONT_MONO,
  getClientBaseUrl,
  escapeHtml,
  renderButton,
  renderEmailLayout,
};
