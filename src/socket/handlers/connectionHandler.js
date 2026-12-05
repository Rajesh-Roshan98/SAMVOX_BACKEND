const SocketRegistry = require("../socketRegistry");
const presenceRooms = require("../rooms/presenceRooms");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");
const groupRooms = require("../rooms/groupRooms");
const GroupRepository = require("../../repositories/groupRepository");
const CacheService = require("../../services/cacheService");
const SessionService = require("../../services/sessionService");
const MessageService = require("../../services/messageService");
const { SOCKET_EVENTS, APP_CONSTANTS } = require("../../constants");

const connectionHandler = {
  handleConnection: async (io, socket) => {
    // Safely extract userId from socket auth context
    const userId = (socket.userId || socket.user?._id || socket.user?.userId)?.toString();

    // Safety net: If they somehow connected without a userId, abort
    if (!userId) return;

    // 1. Pass the entire socket instance for multi-device & session tracking
    const activeConnectionCount = SocketRegistry.addSocket(userId, socket);
    const userSockets = SocketRegistry.getSockets(userId);

    // 2. Join core rooms
    presenceRooms.joinPersonalRoom(socket, userId);
    presenceRooms.joinGlobalPresence(socket);
    
    // Join device-specific room if deviceId is present
    if (socket.deviceId) {
      socket.join(`user:${userId}:device:${socket.deviceId}`);
    }

    // 🔥 Update session activity timestamp and metadata on socket connection
    if (socket.sessionId) {
      const clientIp = socket.handshake.address || socket.handshake.headers["x-forwarded-for"] || null;
      const userAgent = socket.handshake.headers["user-agent"] || null;

      SessionService.updateSessionActivity(socket.sessionId, clientIp, userAgent).catch((err) =>
        logger.warn(`Failed to update socket session activity for user ${userId}: ${err.message}`)
      );
    }

    // ==========================================
    // RATE LIMIT DB UPDATES
    // Only hit the DB and rate limit if this is their FIRST active connection
    // ==========================================
    if (activeConnectionCount === 1) {
      const isAllowed = await CacheService.checkSocketConnectionLimit(userId);
      if (isAllowed) {
        
        // 3. Update DB status and Broadcast to friends
        // ------------------------------------------
        // 👈 EXISTING LOGIC RETAINED: status: "online"
        // 🔥 TEACHER'S STRATEGY ADDED: isOnline: true, lastSeen: null, presenceStatus: "online"
        // ------------------------------------------
        await UserService.updatePresence(userId, { 
            status: APP_CONSTANTS.USER.PRESENCE_STATUS.ONLINE,         
            isOnline: true,           
            presenceStatus: APP_CONSTANTS.USER.PRESENCE_STATUS.ONLINE, 
            lastSeen: null            
        });
        
        const SettingsRepository = require("../../repositories/settingsRepository");
        const userSettings = await SettingsRepository.findByUserId(userId);
        if (userSettings?.privacy?.showOnlineStatus !== "nobody") {
          onlineStatusHandler.broadcastOnline(io, userId);
        }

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
    // 🔥 Join all Group Rooms for real-time updates
    // ==========================================
    try {
      // Fetch all groups this user belongs to
      let userGroups = await CacheService.getUserGroupsCache(userId);
      
      if (!userGroups) {
        userGroups = await GroupRepository.getUserGroups(userId);
        await CacheService.setUserGroupsCache(userId, userGroups); 
      }
      
      if (userGroups && userGroups.length > 0) {
        // Send the socket and the groups to your brilliant new helper function
        groupRooms.joinAllUserGroups(socket, userGroups);
      }
    } catch (error) {
      // 🔥 TWEAK: Replaced console.error with logger.error
      logger.error(`[Socket] Failed to join group rooms for user ${userId}: ${error.message}`);
    }

    // ==========================================
    // 🔥 Mark offline pending messages as delivered & notify senders
    // ==========================================
    if (activeConnectionCount === 1) {
      try {
        const deliveredPairs = await MessageService.markPendingAsDelivered(userId);
        const notifiedTargets = new Set();
        for (const { targetId, senderId } of deliveredPairs) {
          if (!notifiedTargets.has(targetId)) {
            notifiedTargets.add(targetId);
            io.to(targetId).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, { targetId, userId });
          }
          io.to(`user_${senderId}`).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, { targetId, userId });
        }
      } catch (error) {
        logger.warn(`[Socket] Failed to sync pending deliveries for user ${userId}: ${error.message}`);
      }
    }
  }
};

module.exports = connectionHandler;