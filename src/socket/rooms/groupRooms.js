const mongoose = require("mongoose");
const logger = require("../../config/loggerConfig");
const GroupRepository = require("../../repositories/groupRepository");
const AccessControl = require("../../permissions/accessControl");

const groupRooms = {
  joinGroup: async (socket, groupId) => {
    if (!socket || !groupId) return false;

    const userId = (socket.userId || socket.user?._id || socket.user?.userId)?.toString();
    if (!userId) {
      logger.warn(`joinGroup rejected: Unauthenticated socket ${socket.id}`);
      return false;
    }

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      logger.warn(`joinGroup rejected: Invalid groupId ${groupId} from socket ${socket.id}`);
      return false;
    }

    try {
      const group = await GroupRepository.findById(groupId);
      if (!group) {
        logger.warn(`joinGroup rejected: Group ${groupId} not found for socket ${socket.id}`);
        socket.emit("group_error", { message: "Group not found or access denied", code: "GROUP_001" });
        return false;
      }

      const role = AccessControl.getGroupRole(group, userId);
      if (!role) {
        logger.warn(`🛑 BOLA BLOCKED: Socket ${socket.id} (User: ${userId}) attempted unauthorized join to group room ${groupId}`);
        socket.emit("group_error", { message: "Unauthorized to join this group room", code: "GROUP_002" });
        return false;
      }

      const room = groupId.toString();
      // Prevent duplicate joins
      if (!socket.rooms.has(room)) {
        socket.join(room);
        logger.info(`🔌 Socket ${socket.id} (User: ${userId}) joined group room: ${room}`);
      }
      return true;
    } catch (error) {
      logger.error(`❌ Socket joinGroup authorization error for group ${groupId}: ${error.message}`);
      return false;
    }
  },
  
  leaveGroup: (socket, groupId) => {
    if (!socket || !groupId) return;
    const room = groupId.toString();
    
    // 🔥 CONSISTENCY FIX: Prevent duplicate leaves
    if (socket.rooms.has(room)) {
      socket.leave(room);
    }
  },

  // ==========================================
  // 🔥 NEW: Teacher's Requirement added
  // ==========================================
  /**
   * Joins the socket to all groups the user is a member of upon initial connection.
   * @param {Object} socket - The connected socket instance.
   * @param {Array} userGroups - Array of group IDs or populated group objects.
   */
  joinAllUserGroups: (socket, userGroups) => {
    if (!userGroups || !Array.isArray(userGroups)) return;
    
    userGroups.forEach((group) => {
      // ==========================================
      // 🔥 TEACHER FIX: Fault-tolerant loop
      // Prevents a single bad group record from crashing the entire connection bootstrap
      // ==========================================
      try {
        if (!group) return; // Skip null/undefined records safely

        // Safely handles both raw ObjectIds and populated Mongoose objects
        const groupId = group._id ? group._id.toString() : group.toString();
        if (groupId) {
          if (!socket.rooms.has(groupId)) {
            socket.join(groupId);
          }
        }
      } catch (error) {
        logger.error(`❌ Socket Group Join Error for socket ${socket?.id}: ${error.message}`);
      }
    });
  }
};

module.exports = groupRooms;