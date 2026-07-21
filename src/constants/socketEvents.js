/**
 * Standardized Socket.IO Event Names
 * Prevents string typos between the frontend and backend.
 */
const SOCKET_EVENTS = Object.freeze({
  // Connection Events
  CONNECT: "connect",
  DISCONNECT: "disconnect",
  CONNECT_ERROR: "connect_error",
  
  // User Status
  USER_ONLINE: "user:online",
  USER_OFFLINE: "user:offline",
  
  // Chat & Messages
  JOIN_ROOM: "room:join",
  LEAVE_ROOM: "room:leave",
  
  MESSAGE_DELIVERED: "message:delivered",
  MESSAGE_SEEN: "message:seen",
  MESSAGE_DELETED: "message:deleted",
  MESSAGE_EDITED: "message:edited",
  
  // 🔥 NEW: Message Module Events (All Phases integrated)
  MESSAGE_SEND: "message:send",
  MESSAGE_RECEIVED: "message:receive",
  MESSAGE_REACTION: "message:reaction",
  MESSAGE_REACTION_REMOVED: "message:reaction_removed", // 🔥 NEW
  MESSAGE_MENTION: "message:mention",
  MESSAGE_POLL: "message:poll",
  MESSAGE_STARRED: "message:starred", // 🔥 NEW (Useful if syncing across multiple devices for the same user)
  MESSAGE_PINNED: "message:pinned", // 🔥 ADD THIS LINE
  
  // Typing Indicators
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  
  // Notifications
  NEW_NOTIFICATION: "notification:new",
});

module.exports = SOCKET_EVENTS;