/**
 * Triggers for in-app or push notifications
 */
const NOTIFICATION_TYPES = Object.freeze({
  NEW_MESSAGE: "new_message",
  GROUP_INVITE: "group_invite",
  MENTION: "mention", // e.g., @username
  MISSED_CALL: "missed_call",
  SYSTEM_ALERT: "system_alert", // e.g., maintenance warnings
});

module.exports = NOTIFICATION_TYPES;