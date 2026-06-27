const EMITTERS = require("../utils/emitters");
const MessageService = require("../../services/messageService");

const seenHandler = (io, socket) => {
  socket.on(EMITTERS.MESSAGE_SEEN, async ({ targetId, targetModel }) => {
    try {
      const userId = socket.user.userId;
      
      // Update DB
      await MessageService.markAsRead(targetId, userId);

      // Broadcast to the room that messages were read
      const room = targetModel === "Group" ? `group_${targetId}` : `chat_${targetId}`;
      socket.to(room).emit(EMITTERS.MESSAGE_SEEN, { userId, targetId });

    } catch (error) {
      console.error("Seen Handler Error:", error.message);
    }
  });
};

module.exports = seenHandler;