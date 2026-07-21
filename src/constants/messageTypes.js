/**
 * Types of messages that can be sent in a chat
 */
const MESSAGE_TYPES = Object.freeze({
  TEXT: "text",
  IMAGE: "image",
  VIDEO: "video",
  AUDIO: "audio",
  
  // Auto-generated messages (e.g., "User A left the group", "User B changed the group icon")
  SYSTEM: "system", 

  // 🔥 NEW: Added from the complete tech stack (All phases combined)
  FILE: "file",
  VOICE: "voice",
  GIF: "gif",
  LOCATION: "location",
  CONTACT: "contact",
  POLL: "poll"
});

module.exports = MESSAGE_TYPES;