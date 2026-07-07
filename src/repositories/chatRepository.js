const Chat = require("../models/Chat");

const ChatRepository = {
  createChat: async (participants) => {
    return await Chat.create({ participants });
  },

  findChatByParticipants: async (userId1, userId2) => {
    return await Chat.findOne({
      participants: { $all: [userId1, userId2], $size: 2 },
    }).lean();
  },

  getUserChats: async (userId) => {
    return await Chat.find({ participants: userId })
      // 🔥 UPDATED: Replaced 'firstName lastName' with 'name username' to match the User model
      .populate("participants", "name username avatar status")
      .populate("lastMessage")
      .sort({ updatedAt: -1 })
      .lean();
  },

  updateLastMessage: async (chatId, messageId) => {
    return await Chat.findByIdAndUpdate(chatId, { lastMessage: messageId });
  },
};

module.exports = ChatRepository;