const Message = require("../models/Message");

const MessageRepository = {
  // ==========================================
  // EXISTING LOGIC (PRESERVED 100%)
  // ==========================================
  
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
  },

  // ==========================================
  // 🔥 NEW: Message Module Upgrades (Phases 1, 2, & 3)
  // ==========================================

  // --- Utility Lookups ---
  getMessageById: async (messageId) => {
    return await Message.findById(messageId).populate("sender", "name username avatar");
  },

  // --- Phase 1: Editing & Soft Deletes ---
  updateMessageContent: async (messageId, content, editedAt) => {
    return await Message.findByIdAndUpdate(
      messageId,
      { $set: { content, isEdited: true, editedAt } },
      { new: true }
    ).populate("sender", "name username avatar");
  },

  softDeleteMessage: async (messageId, deletedForEveryone, userId) => {
    const updateQuery = deletedForEveryone
      ? { $set: { deletedForEveryone: true } } // Deletes for everyone in the chat
      : { $addToSet: { deletedForUsers: userId } }; // Hides it only for the person who clicked delete

    return await Message.findByIdAndUpdate(messageId, updateQuery, { new: true });
  },

  // --- Phase 1: Advanced Status Tracking ---
  markAsDelivered: async (targetId, userId) => {
    return await Message.updateMany(
      { targetId, "status.delivered": false, sender: { $ne: userId } },
      { 
        $set: { "status.delivered": true },
        $addToSet: { deliveredTo: userId }
      }
    );
  },

  markAsSeen: async (targetId, userId) => {
    return await Message.updateMany(
      { targetId, "status.seen": false, sender: { $ne: userId } },
      { 
        $set: { "status.seen": true, "status.delivered": true },
        $addToSet: { 
          seenBy: { userId, seenAt: new Date() },
          deliveredTo: userId // If they saw it, they definitely received it
        }
      }
    );
  },

  // 🔥 NEW: Marks a SINGLE message as seen (Requested by Controller)
  markMessageAsSeen: async (messageId, userId) => {
    return await Message.findByIdAndUpdate(
      messageId,
      { 
        $set: { "status.seen": true, "status.delivered": true },
        $addToSet: { 
          seenBy: { userId, seenAt: new Date() },
          deliveredTo: userId
        }
      },
      { new: true }
    ).populate("sender", "name username avatar");
  },

  // --- Phase 2: Reactions & Pinning ---
  addReaction: async (messageId, userId, emoji) => {
    // 1. First, pull (remove) any existing reaction from this user on this message
    await Message.updateOne(
      { _id: messageId },
      { $pull: { reactions: { userId } } }
    );
    
    // 2. Then, push the new emoji reaction
    return await Message.findByIdAndUpdate(
      messageId,
      { $push: { reactions: { userId, emoji } } },
      { new: true }
    ).populate("sender", "name username avatar");
  },

  // 🔥 NEW: Removes a specific reaction (Requested by Controller)
  removeReaction: async (messageId, userId, emoji) => {
    return await Message.findByIdAndUpdate(
      messageId,
      { $pull: { reactions: { userId, emoji } } },
      { new: true }
    ).populate("sender", "name username avatar");
  },

  updatePinStatus: async (messageId, pinned) => {
    return await Message.findByIdAndUpdate(
      messageId,
      { $set: { pinned } },
      { new: true }
    );
  },

  // 🔥 NEW: Toggles a star on a message (Requested by Controller)
  starMessage: async (messageId, starred, userId) => {
    const updateQuery = starred 
      ? { $addToSet: { starredBy: userId } } // Push user into array
      : { $pull: { starredBy: userId } };    // Remove user from array

    return await Message.findByIdAndUpdate(messageId, updateQuery, { new: true })
      .populate("sender", "name username avatar");
  },

  // --- Phase 2 & 3: Advanced Search (Using the Text Index) ---
  searchMessages: async (query, targetId, page = 1, limit = 20) => {
    const skip = (page - 1) * limit;
    
    // Uses the { content: "text" } index you built in messageIndexes.js
    const searchQuery = { $text: { $search: query } };
    
    // If a targetId is provided, only search within that specific chat
    if (targetId) {
      searchQuery.targetId = targetId;
    }

    return await Message.find(searchQuery)
      .populate("sender", "name username avatar")
      .sort({ score: { $meta: "textScore" } }) // Sorts by best match first, not just time
      .skip(skip)
      .limit(limit)
      .lean();
  },

  // --- Phase 3: Cron Job Utilities (The Digital Janitor) ---
  getExpiredMessages: async (currentDate) => {
    // Finds all disappearing messages where the expiration time has passed
    return await Message.find({
      isDisappearing: true,
      expiresAt: { $lte: currentDate }
    }).lean();
  },

  bulkHardDelete: async (messageIds) => {
    // Permanently wipes the expired messages from the database
    return await Message.deleteMany({ _id: { $in: messageIds } });
  }
};

module.exports = MessageRepository;