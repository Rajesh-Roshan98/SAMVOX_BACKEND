const SocketRegistry = require("../socketRegistry");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE

const disconnectHandler = {
  handleDisconnect: async (io, socket) => {
    const userId = socket.user?._id || socket.user?.userId;

    // Remove this specific device from the registry
    // isCompletelyOffline is exactly equivalent to checking if userSockets.size === 0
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
          await UserService.updateProfile(userId, { 
            status: "offline", 
            lastSeen: new Date() 
          });
          onlineStatusHandler.broadcastOffline(io, userId);
          logger.info(`💤 User completely offline: ${userId}`);
        } else {
          logger.warn(`🛑 Disconnect toggle spam blocked for user: ${userId}`);
        }
      } catch (error) {
        logger.error(`Error updating disconnect status for ${userId}: ${error.message}`);
      }
    } else {
      // User closed a tab, but still has other tabs/devices open. 
      // They are still online! No DB spam happens.
      logger.info(`📱 User ${userId} closed a connection, but remains online on other devices.`);
    }
  }
};

module.exports = disconnectHandler;