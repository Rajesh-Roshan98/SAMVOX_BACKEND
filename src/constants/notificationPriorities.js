/**
 * Delivery and urgency priority levels for notifications.
 * Controls queue processing precedence and DND bypass rules.
 */
const NOTIFICATION_PRIORITIES = Object.freeze({
  LOW: "LOW",           // Non-urgent background items, daily digests, tips
  NORMAL: "NORMAL",     // Standard messages, mentions, group activity (Default)
  HIGH: "HIGH",         // Group invites, direct admin notices, data export ready
  CRITICAL: "CRITICAL", // Security alerts, account lockouts, suspicious logins (bypasses DND)
});

module.exports = NOTIFICATION_PRIORITIES;