const groupRooms = {
  joinGroup: (socket, groupId) => {
    socket.join(groupId.toString());
  },
  
  leaveGroup: (socket, groupId) => {
    socket.leave(groupId.toString());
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
      // Safely handles both raw ObjectIds and populated Mongoose objects
      const groupId = group._id ? group._id.toString() : group.toString();
      if (groupId) {
        socket.join(groupId);
      }
    });
  }
};

module.exports = groupRooms;