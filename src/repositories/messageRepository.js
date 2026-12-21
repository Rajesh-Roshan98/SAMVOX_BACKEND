const Message = require("../models/Message");
const { APP_CONSTANTS } = require("../constants");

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

  getMessagesByTarget: async (
    targetId,
    page = APP_CONSTANTS.DEFAULT_PAGE,
    limit = APP_CONSTANTS.CHAT.MESSAGES_PAGE_LIMIT,
    userId = null
  ) => {
    const skip = (page - 1) * limit;
    const filter = { targetId };
    if (userId) {
      filter.deletedForUsers = { $ne: userId };
    }

    return await Message.find(filter)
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
      ? {
          $set: {
            deletedForEveryone: true,
            content: "This message was deleted",
            ciphertext: null,
            iv: null,
            mediaIv: null,
            originalMimeType: null,
            originalFileName: null,
            originalSize: null,
            mediaUrl: null,
            mediaDetails: null,
            attachments: [],
            location: null,
            contact: null,
            poll: null,
          },
        }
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
  searchMessages: async (
    query,
    targetId,
    page = APP_CONSTANTS.DEFAULT_PAGE,
    limit = APP_CONSTANTS.DEFAULT_LIMIT
  ) => {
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

  countSearchMessages: async (query, targetId) => {
    const searchQuery = { $text: { $search: query } };
    if (targetId) {
      searchQuery.targetId = targetId;
    }
    return await Message.countDocuments(searchQuery);
  },

  // --- Phase 3/4: Cron Job Utilities (The Digital Janitor) ---
  getExpiredMessages: async (currentDate = new Date(), limit = APP_CONSTANTS.CLEANUP.BATCH_SIZE) => {
    // Finds all disappearing messages where the expiration time has passed
    return await Message.find({
      isDisappearing: true,
      expiresAt: { $exists: true, $ne: null, $lte: currentDate }
    })
      .limit(limit)
      .lean();
  },

  findExpiredDisappearingMessages: async (limit = APP_CONSTANTS.CLEANUP.BATCH_SIZE) => {
    return await MessageRepository.getExpiredMessages(new Date(), limit);
  },

  findEligibleSoftDeletedMessages: async (olderThanDate, limit = APP_CONSTANTS.CLEANUP.BATCH_SIZE) => {
    return await Message.find({
      $or: [{ deletedForEveryone: true }, { isDeleted: true }],
      updatedAt: { $lt: olderThanDate }
    })
      .limit(limit)
      .lean();
  },

  bulkHardDelete: async (messageIds) => {
    // Permanently wipes the expired messages from the database
    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return { deletedCount: 0 };
    }
    return await Message.deleteMany({ _id: { $in: messageIds } });
  },

  deleteMessagesByIds: async (messageIds) => {
    return await MessageRepository.bulkHardDelete(messageIds);
  }
};

module.exports = MessageRepository;