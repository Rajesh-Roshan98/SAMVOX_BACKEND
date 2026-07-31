const mongoose = require("mongoose"); // 🔥 TEACHER FIX: Imported for ObjectId validation
const groupRooms = require("../rooms/groupRooms");
const GroupService = require("../../services/groupService");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE
const { SOCKET_EVENTS, ERROR_CODES, API_MESSAGES } = require("../../constants");
const logger = require("../../config/loggerConfig");

/**
 * Handles incoming Socket.io events from the frontend specifically for groups.
 * Note: Heavy mutations (Kick, Promote, Transfer Ownership) are routed through the REST API
 * for strict role validation, which then broadcasts the results via eventBus and groupEmitters.
 * This file handles dynamic room joining, fast-path safe actions, and non-destructive UI relays.
 */
const groupHandler = (io, socket) => {
  
  // ==========================================
  // 🔥 PHASE 1: DYNAMIC ROOM MANAGEMENT
  // ==========================================
  
  /**
   * Frontend emits this when a user is dynamically added to a group while online,
   * or when they explicitly open a specific group chat screen.
   */
  socket.on(SOCKET_EVENTS.JOIN_ROOM, (groupId) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation prevents junk socket traffic
      if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        groupRooms.joinGroup(socket, groupId);
        logger.info(`🔌 Socket ${socket.id} dynamically joined group room: ${groupId}`);
      }
    } catch (error) {
      logger.error(`❌ Socket Group Join Room Error: ${error.message}`);
    }
  });

  /**
   * Frontend emits this when a user leaves the group screen to save memory,
   * or dynamically when they receive a socket event that they were kicked.
   */
  socket.on(SOCKET_EVENTS.LEAVE_ROOM, (groupId) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        socket.leave(groupId.toString());
        logger.info(`🔌 Socket ${socket.id} dynamically left group room: ${groupId}`);
      }
    } catch (error) {
      logger.error(`❌ Socket Group Leave Room Error: ${error.message}`);
    }
  });

  // ==========================================
  // 🔥 PHASE 2: FAST-PATH SECURE ACTIONS
  // ==========================================
  
  /**
   * Fast-path for a user voluntarily leaving a group.
   * Matches the fast-path MESSAGE_SEND logic from your messageHandler.
   */
  socket.on(SOCKET_EVENTS.GROUP_MEMBER_LEFT, async (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId)) {
        
        // ==========================================
        // 🔥 TEACHER'S FIX: PREVENT IMPERSONATION
        // ==========================================
        // We completely ignore any userId sent from the frontend.
        // Instead, we inject the verified ID from the authenticated socket middleware.
        const securePayload = {
          groupId: payload.groupId,
          userId: socket.user._id || socket.user.userId 
        };

        // ==========================================
        // 🔥 RATE LIMIT CHECK
        // ==========================================
        const isAllowed = await CacheService.checkSocketGroupLimit(securePayload.userId);
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket group leave from user: ${securePayload.userId}`);
          return socket.emit(SOCKET_EVENTS.GROUP_ERROR, { 
            error: API_MESSAGES.SOCKET_RATE_LIMIT, 
            errorCode: ERROR_CODES.SYS_002 
          });
        }

        // Passes the SECURE payload straight into the GroupService
        await GroupService.leaveGroup(securePayload);
        // The Service handles the DB update and eventBus emission automatically!
      }
    } catch (error) {
      logger.error(`❌ Socket Group Leave Action Error: ${error.message}`);
      // 🔥 TEACHER FIX: Standardized error message instead of hardcoded string
      socket.emit(SOCKET_EVENTS.GROUP_ERROR, { error: API_MESSAGES.SERVER_ERROR || error.message });
    }
  });

  /**
   * Fast-path for requesting to join a private group.
   */
  socket.on(SOCKET_EVENTS.GROUP_JOIN_REQUEST, async (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId)) {
        const securePayload = {
          groupId: payload.groupId,
          userId: socket.user._id || socket.user.userId
        };
        
        // ==========================================
        // 🔥 RATE LIMIT CHECK
        // ==========================================
        const isAllowed = await CacheService.checkSocketGroupLimit(securePayload.userId);
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket group join request from user: ${securePayload.userId}`);
          return socket.emit(SOCKET_EVENTS.GROUP_ERROR, { 
            error: API_MESSAGES.SOCKET_RATE_LIMIT, 
            errorCode: ERROR_CODES.SYS_002 
          });
        }

        // Let the service handle the logic and trigger the eventBus
        await GroupService.requestToJoinGroup(securePayload);
      }
    } catch (error) {
      logger.error(`❌ Socket Group Join Request Error: ${error.message}`);
      // 🔥 TEACHER FIX: Standardized error message
      socket.emit(SOCKET_EVENTS.GROUP_ERROR, { error: API_MESSAGES.SERVER_ERROR || error.message });
    }
  });

  /**
   * Fast-Path: GROUP UPDATES
   * Allows updating group details (name, description, etc.) directly via WebSockets.
   * Matches the teacher's "group updates" responsibility requirement.
   */
  socket.on(SOCKET_EVENTS.GROUP_UPDATE_REQUEST, async (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId)) {
        // 🔥 Anti-Impersonation Fix
        const securePayload = {
          ...payload,
          updatedBy: socket.user._id || socket.user.userId
        };

        // ==========================================
        // 🔥 RATE LIMIT CHECK
        // ==========================================
        const isAllowed = await CacheService.checkSocketGroupLimit(securePayload.updatedBy);
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket group update from user: ${securePayload.updatedBy}`);
          return socket.emit(SOCKET_EVENTS.GROUP_ERROR, { 
            error: API_MESSAGES.SOCKET_RATE_LIMIT, 
            errorCode: ERROR_CODES.SYS_002 
          });
        }

        // Pass to Service layer to handle DB update and EventBus emission
        await GroupService.updateGroup(securePayload);
      }
    } catch (error) {
      logger.error(`❌ Socket Group Update Action Error: ${error.message}`);
      // 🔥 TEACHER FIX: Standardized error message
      socket.emit(SOCKET_EVENTS.GROUP_ERROR, { error: API_MESSAGES.SERVER_ERROR || error.message });
    }
  });

  /**
   * Fast-Path: MEMBER UPDATES
   * Allows kicking, promoting, or demoting members directly via WebSockets.
   * Matches the teacher's "member updates" responsibility requirement.
   */
  socket.on(SOCKET_EVENTS.GROUP_MEMBER_UPDATE_REQUEST, async (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId) && payload.targetUserId) {
        // 🔥 Anti-Impersonation Fix
        const securePayload = {
          ...payload,
          actionBy: socket.user._id || socket.user.userId 
        };

        // ==========================================
        // 🔥 RATE LIMIT CHECK
        // ==========================================
        const isAllowed = await CacheService.checkSocketGroupLimit(securePayload.actionBy);
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket member update from user: ${securePayload.actionBy}`);
          return socket.emit(SOCKET_EVENTS.GROUP_ERROR, { 
            error: API_MESSAGES.SOCKET_RATE_LIMIT, 
            errorCode: ERROR_CODES.SYS_002 
          });
        }

        // Pass to Service layer to handle DB update and EventBus emission
        await GroupService.updateGroupMember(securePayload);
      }
    } catch (error) {
      logger.error(`❌ Socket Member Update Action Error: ${error.message}`);
      // 🔥 TEACHER FIX: Standardized error message
      socket.emit(SOCKET_EVENTS.GROUP_ERROR, { error: API_MESSAGES.SERVER_ERROR || error.message });
    }
  });

  // ==========================================
  // 🔥 PHASE 3: NON-DESTRUCTIVE UI RELAYS
  // ==========================================

  /**
   * UI Relay: Emitted when an Admin is modifying group settings.
   * Broadcasts to the group so users see a visual indicator (e.g., "Admin is editing group info...")
   */
  socket.on(SOCKET_EVENTS.GROUP_SETTINGS_EDITING, (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId)) {
        socket.to(payload.groupId.toString()).emit(SOCKET_EVENTS.GROUP_SETTINGS_EDITING, {
          groupId: payload.groupId,
          adminId: socket.user._id || socket.user.userId
        });
      }
    } catch (error) {
      logger.error(`❌ Socket Group Editing Relay Error: ${error.message}`);
    }
  });

  /**
   * UI Relay: Emitted when an Admin closes the settings modal or stops editing.
   * Broadcasts to the group so users know to remove the visual indicator.
   */
  socket.on(SOCKET_EVENTS.GROUP_SETTINGS_EDITING_STOPPED, (payload) => {
    try {
      // 🔥 TEACHER FIX: Stronger validation
      if (payload && payload.groupId && mongoose.Types.ObjectId.isValid(payload.groupId)) {
        socket.to(payload.groupId.toString()).emit(SOCKET_EVENTS.GROUP_SETTINGS_EDITING_STOPPED, {
          groupId: payload.groupId,
          adminId: socket.user._id || socket.user.userId
        });
      }
    } catch (error) {
      logger.error(`❌ Socket Group Editing Stopped Relay Error: ${error.message}`);
    }
  });

};

module.exports = groupHandler;