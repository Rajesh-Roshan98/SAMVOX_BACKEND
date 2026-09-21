/**
 * Lifecycle and visibility state of notification records.
 */
const NOTIFICATION_STATUS = Object.freeze({
  UNREAD: "UNREAD",   // Delivered, pending user interaction (counts toward badge count)
  READ: "READ",       // Acknowledged/opened by user (decrements badge count)
  DELETED: "DELETED", // Soft-deleted by user (hidden from active queries, awaiting TTL sweep)
});

module.exports = NOTIFICATION_STATUS;