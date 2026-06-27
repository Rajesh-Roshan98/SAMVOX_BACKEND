/**
 * Types of messages that can be sent in a chat
 */
const MESSAGE_TYPES = Object.freeze({
  TEXT: "text",
  IMAGE: "image",
  VIDEO: "video",
  AUDIO: "audio",
  DOCUMENT: "document",
  
  // Auto-generated messages (e.g., "User A left the group", "User B changed the group icon")
  SYSTEM: "system", 
});

module.exports = MESSAGE_TYPES;