/**
 * High-level functional categories for grouping and filtering notifications.
 */
const NOTIFICATION_CATEGORIES = Object.freeze({
  CHAT: "CHAT",         // Direct 1-on-1 messages, replies, media drops
  GROUP: "GROUP",       // Group invites, join requests, member actions, role changes
  ACCOUNT: "ACCOUNT",   // Profile updates, data exports, storage alerts
  SYSTEM: "SYSTEM",     // Platform announcements, maintenance, downtime notices
  SECURITY: "SECURITY", // Password changes, 2FA alerts, new device logins, lockouts
});

module.exports = NOTIFICATION_CATEGORIES;