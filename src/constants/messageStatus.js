/**
 * Represents the delivery and interaction lifecycle of a single message.
 * Used for read receipts and UI state rendering.
 */
const MESSAGE_STATUS = Object.freeze({
  PENDING: "pending",     // Message is being processed/uploaded (UI: Clock icon)
  SENT: "sent",           // Reached the server successfully (UI: Single checkmark)
  DELIVERED: "delivered", // Reached the recipient's device (UI: Double checkmark)
  READ: "read",           // Recipient has opened the chat (UI: Blue double checkmark)
  FAILED: "failed",       // Network error or blocked (UI: Red exclamation mark)
  
  // 🔥 Optional state flags for advanced tracking
  EDITED: "edited",       // Indicates the payload was modified after being 'SENT'
  DELETED: "deleted"      // Tombstone state (e.g., "This message was deleted")
});

module.exports = MESSAGE_STATUS;