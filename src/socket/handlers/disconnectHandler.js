const SocketRegistry = require("../socketRegistry");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE
const { SOCKET_EVENTS, APP_CONSTANTS } = require("../../constants"); // 🔥 TEACHER'S STRATEGY: IMPORT SOCKET EVENTS

const disconnectHandler = {
  handleDisconnect: async (io, socket, reason = "unknown") => {
    const userId = (socket.userId || socket.user?._id || socket.user?.userId)?.toString();

    // Safety guard
    if (!userId) return;

    // Remove this specific socket from the multi-device registry
    const isCompletelyOffline = SocketRegistry.removeSocket(userId, socket.id);

    // ==========================================
    // 🔥 TEACHER'S FIX ALREADY IMPLEMENTED:
    // The DB update and Rate Limiter only trigger on the Online ➡️ Offline transition!
    // ==========================================
    if (isCompletelyOffline) {
      try {
        // 🔥 RATE LIMIT DB UPDATES
        const isAllowed = await CacheService.checkSocketConnectionLimit(userId);
        
        if (isAllowed) {
          const disconnectTime = new Date(); // Captured to ensure DB and socket emit use the exact same timestamp

          // ------------------------------------------
          // 👈 EXISTING LOGIC RETAINED: status: "offline", lastSeen
          // 🔥 TEACHER'S STRATEGY ADDED: isOnline: false, presenceStatus: "offline"
          // ------------------------------------------
          await UserService.updatePresence(userId, { 
            status: APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE, 
            isOnline: false,
            presenceStatus: APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
            lastSeen: disconnectTime 
          });

          // Existing broadcast handler (untouched)
          onlineStatusHandler.broadcastOffline(io, userId);

          // ==========================================
          // 🔥 TEACHER'S STRATEGY: EMIT USER_OFFLINE
          // Broadcasts to the global room so clients instantly update UI
          // ==========================================
          io.to("global_presence").emit(SOCKET_EVENTS.USER_OFFLINE, {
            userId: userId,
            isOnline: false,
            lastSeen: disconnectTime
          });

          logger.info(`💤 User completely offline: ${userId} | Device: ${socket.deviceId || "N/A"} | Reason: ${reason}`);
        } else {
          logger.warn(`🛑 Disconnect toggle spam blocked for user: ${userId}`);
        }
      } catch (error) {
        logger.error(`Error updating disconnect status for ${userId}: ${error.message}`);
      }
    } else {
      // User closed a tab/device, but still has other sessions active
      logger.info(`📱 User ${userId} closed connection [Device: ${socket.deviceId || "N/A"}, Reason: ${reason}], but remains online on other devices.`);
    }
  }
};

module.exports = disconnectHandler;