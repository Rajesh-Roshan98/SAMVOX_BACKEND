const Message = require("../models/Message");

const MessageRepository = {
  createMessage: async (messageData) => {
    const message = await Message.create(messageData);
    // Populate the sender data immediately so the socket can broadcast the full user info
    // 🔥 UPDATED: Replaced 'firstName lastName' with 'name username'
    return await message.populate("sender", "name username avatar");
  },

  getMessagesByTarget: async (targetId, page = 1, limit = 50) => {
    const skip = (page - 1) * limit;

    return await Message.find({ targetId })
      // 🔥 UPDATED: Replaced 'firstName lastName' with 'name username'
      .populate("sender", "name username avatar")
      .sort({ createdAt: -1 }) // Load newest messages first
      .skip(skip)
      .limit(limit)
      .lean();
  },

  markAsRead: async (targetId, userId) => {
    return await Message.updateMany(
      { targetId, readBy: { $ne: userId } },
      { $addToSet: { readBy: userId } }
    );
  },

  deleteMessage: async (messageId) => {
    return await Message.findByIdAndDelete(messageId);
  }
};

module.exports = MessageRepository;