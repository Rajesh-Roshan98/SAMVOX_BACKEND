const SocketRegistry = require("../socketRegistry");
const presenceRooms = require("../rooms/presenceRooms");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");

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
  }
};

module.exports = connectionHandler;