const chatRooms = require("../rooms/chatRooms");
const groupRooms = require("../rooms/groupRooms");

const messageHandler = (io, socket) => {
  // Frontend emits this when the user opens the app to subscribe to their active chats
  socket.on("join_active_chats", (chatIds, groupIds) => {
    if (chatIds && Array.isArray(chatIds)) {
      chatIds.forEach(id => chatRooms.joinDirectChat(socket, id));
    }
    
    if (groupIds && Array.isArray(groupIds)) {
      groupIds.forEach(id => groupRooms.joinGroup(socket, id));
    }
  });
};

module.exports = messageHandler;