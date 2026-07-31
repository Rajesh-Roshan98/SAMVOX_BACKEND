const logger = require("../../config/loggerConfig"); // 🔥 Imported logger to handle the catch block

const groupRooms = {
  joinGroup: (socket, groupId) => {
    if (!socket || !groupId) return;
    const room = groupId.toString();
    
    // 🔥 CONSISTENCY FIX: Prevent duplicate joins just like chatRooms.js
    if (!socket.rooms.has(room)) {
      socket.join(room);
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