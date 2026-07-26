const SocketRegistry = require("../socketRegistry");
const presenceRooms = require("../rooms/presenceRooms");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");

// ==========================================
// 🔥 NEW: Imports for Group Rooms
// ==========================================
const groupRooms = require("../rooms/groupRooms");
const GroupRepository = require("../../repositories/groupRepository");

const connectionHandler = {
  handleConnection: async (io, socket) => {
    const userId = socket.user.userId;

    // 1. Add to the multi-device registry
    SocketRegistry.addSocket(userId, socket.id);

    // 2. Join core rooms
    presenceRooms.joinPersonalRoom(socket, userId);
    presenceRooms.joinGlobalPresence(socket);

    // 3. Update DB status and Broadcast to friends
    await UserService.updateProfile(userId, { status: "online" });
    onlineStatusHandler.broadcastOnline(io, userId);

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
      console.error(`[Socket] Failed to join group rooms for user ${userId}:`, error.message);
    }
  }
};

module.exports = connectionHandler;