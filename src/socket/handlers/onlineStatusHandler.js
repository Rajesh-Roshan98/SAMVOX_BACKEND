const EMITTERS = require("../utils/emitters");

const onlineStatusHandler = {
  broadcastOnline: (io, userId) => {
    io.to("global_presence").emit(EMITTERS.USER_ONLINE, { userId, status: "online" });
  },

  broadcastOffline: (io, userId) => {
    io.to("global_presence").emit(EMITTERS.USER_OFFLINE, { userId, status: "offline", lastSeen: new Date() });
  }
};

module.exports = onlineStatusHandler;