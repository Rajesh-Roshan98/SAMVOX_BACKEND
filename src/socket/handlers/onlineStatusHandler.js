// Adjust the relative path if your socketevents.js is located elsewhere
const SOCKET_EVENTS = require("../../constants/socketevents");

const onlineStatusHandler = {
  broadcastOnline: (io, userId) => {
    io.to("global_presence").emit(SOCKET_EVENTS.USER_ONLINE, { userId, status: "online" });
  },

  broadcastOffline: (io, userId) => {
    io.to("global_presence").emit(SOCKET_EVENTS.USER_OFFLINE, { userId, status: "offline", lastSeen: new Date() });
  }
};

module.exports = onlineStatusHandler;