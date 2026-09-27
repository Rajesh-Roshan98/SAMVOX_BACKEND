const { SOCKET_EVENTS, APP_CONSTANTS } = require("../../constants");
const logger = require("../../config/loggerConfig");
const SocketRegistry = require("../socketRegistry");

const onlineStatusHandler = {
  broadcastOnline: (io, userId) => {
    try {
      // ==========================================
      // 🔥 TEACHER FIX: MULTI-DEVICE PRESENCE (Spam Prevention)
      // Only emit ONLINE to the network if this is the FIRST connection (0 -> 1)
      // ==========================================
      const activeConnections = SocketRegistry.getSocketCount(userId);
      
      if (activeConnections === 1) {
        io.to("global_presence").emit(SOCKET_EVENTS.USER_ONLINE, { userId, status: APP_CONSTANTS.USER.PRESENCE_STATUS.ONLINE });
      }
    } catch (error) {
      logger.error(`❌ Failed to broadcast online status for user ${userId}: ${error.message}`);
    }
  },

  broadcastOffline: (io, userId) => {
    try {
      // ==========================================
      // 🔥 TEACHER FIX: MULTI-DEVICE PRESENCE (Spam Prevention)
      // Only emit OFFLINE if the user has completely closed ALL tabs/devices (Count === 0)
      // ==========================================
      const activeConnections = SocketRegistry.getSocketCount(userId);
      
      if (activeConnections === 0) {
        io.to("global_presence").emit(SOCKET_EVENTS.USER_OFFLINE, { userId, status: APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE, lastSeen: new Date() });
      }
    } catch (error) {
      logger.error(`❌ Failed to broadcast offline status for user ${userId}: ${error.message}`);
    }
  }
};

module.exports = onlineStatusHandler;