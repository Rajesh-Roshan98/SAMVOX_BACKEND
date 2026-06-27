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
  
  SEND_MESSAGE: "message:send",
  RECEIVE_MESSAGE: "message:receive",
  MESSAGE_DELIVERED: "message:delivered",
  MESSAGE_SEEN: "message:seen",
  MESSAGE_DELETED: "message:deleted",
  MESSAGE_EDITED: "message:edited",
  
  // Typing Indicators
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  
  // Notifications
  NEW_NOTIFICATION: "notification:new",
});

module.exports = SOCKET_EVENTS;