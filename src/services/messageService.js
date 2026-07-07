const MessageRepository = require("../repositories/messageRepository");
const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const AccessControl = require("../permissions/accessControl");
const eventBus = require("../events/eventBus");

const MessageService = {
  sendMessage: async (messageData) => {
    // 1. Validate Target Exists
    let target;
    if (messageData.targetModel === "Chat") {
      target = await ChatRepository.findChatByParticipants(
        messageData.sender,
        messageData.targetId,
      );
      // Auto-create 1-on-1 chat if it doesn't exist yet
      if (!target) {
        target = await ChatRepository.createChat([
          messageData.sender,
          messageData.targetId,
        ]);
        messageData.targetId = target._id;
      }

      // ==========================================
      // 🔥 SUGGESTION 8: THE "SNEAKY SENDER" CHECK 
      // (Commented out to preserve existing logic)
      // ==========================================
      /*
      // If the chat already exists, verify the sender is actually in the participants array.
      // This prevents a hacker from sending an attachment URL to a private chat they aren't part of!
      if (target && !target.participants.includes(messageData.sender)) {
        throw { 
          statusCode: 403, 
          message: "Unauthorized: You do not belong to this chat room" 
        };
      }
      */

    } else {
      target = await GroupRepository.findById(messageData.targetId);
      if (!target) throw { statusCode: 404, message: "Group not found" };

      // Ensure sender is actually a member of the group
      if (!AccessControl.getGroupRole(target, messageData.sender)) {
        throw {
          statusCode: 403,
          message: "You are not a member of this group",
        };
      }
    }

    // 2. Save Message to DB
    const newMessage = await MessageRepository.createMessage(messageData);

    // 3. Fire Background Events (Updates lastMessage, triggers Sockets and Push Notifications)
    eventBus.emit("message:new", newMessage);

    return newMessage;
  },

  deleteMessage: async (messageId, currentUser) => {
    const message = await MessageRepository.findById(messageId);
    if (!message) throw { statusCode: 404, message: "Message not found" };

    // Entity-level check: Are they the sender or a System Admin?
    if (!AccessControl.canModifyMessage(message, currentUser)) {
      throw {
        statusCode: 403,
        message: "You do not have permission to delete this message",
      };
    }

    await MessageRepository.deleteMessage(messageId);

    // Tell connected clients to remove the bubble from the screen
    eventBus.emit("socket:message_deleted", {
      messageId,
      targetId: message.targetId,
    });

    return true;
  },
};

module.exports = MessageService;