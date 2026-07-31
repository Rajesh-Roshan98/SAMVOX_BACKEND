const SocketRegistry = require("../socketRegistry");
const presenceRooms = require("../rooms/presenceRooms");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");
const groupRooms = require("../rooms/groupRooms");
const GroupRepository = require("../../repositories/groupRepository");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE

const connectionHandler = {
  handleConnection: async (io, socket) => {
    // 🔥 TWEAK: Safely extract userId identically to your other handlers
    const userId = socket.user?._id || socket.user?.userId;

    // Safety net: If they somehow connected without a userId, just return
    if (!userId) return;

    // 1. Add to the multi-device registry
    SocketRegistry.addSocket(userId, socket.id);
    
    // 🔥 Get the current number of active connections for this user
    const userSockets = SocketRegistry.getSockets(userId);

    // 2. Join core rooms
    presenceRooms.joinPersonalRoom(socket, userId);
    presenceRooms.joinGlobalPresence(socket);

    // ==========================================
    // 🔥 NEW: RATE LIMIT DB UPDATES (Teacher's Fix)
    // Only hit the DB and rate limit if this is their FIRST active connection
    // ==========================================
    if (userSockets && userSockets.size === 1) {
      const isAllowed = await CacheService.checkSocketConnectionLimit(userId);
      if (isAllowed) {
        // 3. Update DB status and Broadcast to friends
        await UserService.updateProfile(userId, { status: "online" });
        onlineStatusHandler.broadcastOnline(io, userId);
      } else {
        // 🔥 TWEAK: Replaced console.warn with logger.warn
        logger.warn(`🛑 Connection toggle spam blocked for user: ${userId}`);
      }
    } else {
      // The user just opened a 2nd, 3rd, or 4th tab. 
      // They are already marked online, so we skip the DB update!
      logger.info(`🌐 User ${userId} opened a new tab. Total connections: ${userSockets.size}`);
    }

    // ==========================================
    // 🔥 NEW: Join all Group Rooms for real-time updates
    // ==========================================
    try {
      // Fetch all groups this user belongs to
      // (We will make sure this function exists in GroupRepository next!)
      const userGroups = await GroupRepository.getUserGroups(userId);
      
      if (userGroups && userGroups.length > 0) {
        // Send the socket and the groups to your brilliant new helper function
        groupRooms.joinAllUserGroups(socket, userGroups);
      }
    } catch (error) {
      // 🔥 TWEAK: Replaced console.error with logger.error
      logger.error(`[Socket] Failed to join group rooms for user ${userId}: ${error.message}`);
    }
  }
};

module.exports = connectionHandler;