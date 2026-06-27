const EMITTERS = Object.freeze({
  USER_ONLINE: "user:online",
  USER_OFFLINE: "user:offline",
  NEW_MESSAGE: "message:new",
  MESSAGE_DELETED: "message:deleted",
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  MESSAGE_SEEN: "message:seen",
  NEW_NOTIFICATION: "notification:new"
});

module.exports = EMITTERS;