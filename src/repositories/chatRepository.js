const Chat = require("../models/Chat");
const User = require("../models/User"); // 🔥 NEW: Imported User model to enable Direct Chat searching
const { APP_CONSTANTS } = require("../constants"); 

const ChatRepository = {
  // ==========================================
  // 🔥 UPGRADED: Create Operations
  // ==========================================
  createChat: async (chatData, session = null) => {
    // 🔥 UPDATED: Now accepts the full DTO object (chatType, participants, metadata, unreadCounts)
    if (session) {
      // Mongoose requires an array payload when passing a session to create()
      const createdChats = await Chat.create([chatData], { session });
      return createdChats[0];
    }
    return await Chat.create(chatData);
  },

  // ==========================================
  // 🔥 UPGRADED: Read Operations
  // ==========================================
  findChatById: async (chatId) => {
    return await Chat.findById(chatId)
      .populate("participants.userId", "name username avatar status") // 🔥 FIXED: Nested path
      .populate("lastMessage")
      .lean();
  },

  // 🔥 UPDATED: Renamed from findChatByParticipants to match teacher's specs & optimized logic
  findDirectChat: async (userId1, userId2) => {
    // Using the indexed directChatKey is O(1) lightning fast compared to array searching
    const sortedIds = [userId1.toString(), userId2.toString()].sort();
    const directChatKey = `${sortedIds[0]}_${sortedIds[1]}`;

    return await Chat.findOne({
      "metadata.directChatKey": directChatKey,
      chatType: APP_CONSTANTS.CHAT.TYPES.DIRECT // Ensuring type safety
    }).lean();
  },

  // 🔥 UPDATED: Fixed query paths for new schema, added pagination and proper sorting
  getUserChats: async (userId, filter = {}, skip = 0, limit = APP_CONSTANTS.DEFAULT_LIMIT) => {
    // Merge the base userId requirement with any additional filters (like isDeleted: false)
    const query = { "participants.userId": userId, ...filter };

    return await Chat.find(query)
      .populate("participants.userId", "name username avatar status")
      .populate("lastMessage")
      .populate("lastMessageSender", "name avatar") // Missing in old logic, required now
      .sort({ lastMessageAt: -1, updatedAt: -1 }) // Sort by latest message first
      .skip(skip)
      .limit(limit)
      .lean();
  },

  // ==========================================
  // 🔥 FIXED: Advanced 2-Step Search (Teacher's Recommendation)
  // ==========================================
  searchUserChats: async (userId, searchQuery, skip = 0, limit = APP_CONSTANTS.DEFAULT_LIMIT) => {
    const safeQuery = String(searchQuery || "").slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Step 1: Find IDs of other users matching the search query
    const matchingUsers = await User.find({
      _id: { $ne: userId }, // Ignore the current user's own name
      $or: [
        { name: { $regex: safeQuery, $options: "i" } },
        { username: { $regex: safeQuery, $options: "i" } }
      ]
    }).select('_id').lean();
    
    const matchingUserIds = matchingUsers.map(u => u._id);

    // Step 2: Return chats where EITHER the Group Name matches OR (it is a DIRECT chat and the user matches)
    return await Chat.find({
      "participants.userId": userId,
      $or: [
        { "metadata.chatName": { $regex: safeQuery, $options: "i" } },
        { 
          // 🔥 IMPROVED: Only match participants if it is a Direct Chat.
          // This prevents random group chats from showing up just because the user is in them!
          chatType: APP_CONSTANTS.CHAT.TYPES.DIRECT || "direct", 
          "participants.userId": { $in: matchingUserIds } 
        }
      ]
    })
      .populate("participants.userId", "name username avatar status")
      .populate("lastMessage")
      .populate("lastMessageSender", "name avatar")
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  },

  // ==========================================
  // 🔥 UPGRADED: Update Operations
  // ==========================================
  
  // 🔥 UPDATED: Expanded to include lastMessageAt and lastMessageSender from new schema
  updateLastMessage: async (chatId, messageId, senderId, timestamp = Date.now()) => {
    return await Chat.findByIdAndUpdate(
      chatId, 
      { 
        lastMessage: messageId,
        lastMessageSender: senderId,
        lastMessageAt: timestamp
      },
      { new: true }
    );
  },

  // ==========================================
  // 🔥 NEW: Teacher's Required User Preference Methods
  // Utilizes $addToSet (prevents duplicates) and $pull (removes item)
  // ==========================================
  
  archiveChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $addToSet: { archivedBy: userId } }, { new: true });
  },
  
  unarchiveChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $pull: { archivedBy: userId } }, { new: true });
  },

  muteChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $addToSet: { mutedBy: userId } }, { new: true });
  },

  unmuteChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $pull: { mutedBy: userId } }, { new: true });
  },

  pinChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $addToSet: { pinnedBy: userId } }, { new: true });
  },

  unpinChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $pull: { pinnedBy: userId } }, { new: true });
  },

  // Soft deleting pushes the user's ID to an array. It does NOT delete the messages.
  softDeleteChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $addToSet: { deletedForUsers: userId } }, { new: true });
  },

  restoreChat: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $pull: { deletedForUsers: userId } }, { new: true });
  },

  markBlocked: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $addToSet: { blockedBy: userId } }, { new: true });
  },

  unmarkBlocked: async (chatId, userId) => {
    return await Chat.findByIdAndUpdate(chatId, { $pull: { blockedBy: userId } }, { new: true });
  },
  
  // ==========================================
  // 🔥 NEW: Unread Counts Management (Mongoose Map handling)
  // ==========================================
  
  updateUnreadCounts: async (chatId, userIdsToIncrement) => {
    // Dynamically builds an object like: 
    // { "unreadCounts.userB_ID": 1, "unreadCounts.userC_ID": 1 }
    const incPayload = {};
    userIdsToIncrement.forEach((id) => {
      incPayload[`unreadCounts.${id.toString()}`] = 1;
    });

    // Updates all 100 users in a single O(1) database hit!
    return await Chat.findByIdAndUpdate(
      chatId, 
      { $inc: incPayload }, 
      { new: true }
    );
  },

  resetUnreadCount: async (chatId, userId) => {
    const mapKey = `unreadCounts.${userId.toString()}`;
    return await Chat.findByIdAndUpdate(
      chatId, 
      { $set: { [mapKey]: 0 } }, 
      { new: true }
    );
  },

  // ==========================================
  // 🔥 NEW: Group Chat Participant Management
  // ==========================================

  addParticipant: async (chatId, participantData) => {
    // participantData should be formatted by DTO: { userId, role }
    return await Chat.findByIdAndUpdate(
      chatId,
      { $addToSet: { participants: participantData } },
      { new: true }
    );
  },

  removeParticipant: async (chatId, userId) => {
    // Pulls the specific user object out of the nested array
    return await Chat.findByIdAndUpdate(
      chatId,
      { $pull: { participants: { userId: userId } } },
      { new: true }
    );
  },

  // ==========================================
  // 🔥 NEW: Clear Chat History Tracking
  // ==========================================

  updateClearedAt: async (chatId, userId) => {
    const mapKey = `clearedAt.${userId.toString()}`;
    return await Chat.findByIdAndUpdate(
      chatId,
      { $set: { [mapKey]: new Date() } },
      { new: true }
    );
  },
  
  // ==========================================
  // 🔥 NEW: Group Chat Settings & Metadata
  // ==========================================

  updateGroupMetadata: async (chatId, { chatName, chatDescription, chatAvatar }) => {
    const updateFields = {};
    // Dynamically build the $set object using Mongoose dot notation
    if (chatName !== undefined) updateFields["metadata.chatName"] = chatName;
    if (chatDescription !== undefined) updateFields["metadata.chatDescription"] = chatDescription;
    if (chatAvatar !== undefined) updateFields["metadata.chatAvatar"] = chatAvatar;

    return await Chat.findByIdAndUpdate(
      chatId,
      { $set: updateFields },
      { new: true }
    );
  },

  updateChatState: async (chatId, { isLocked, isActive }) => {
    const updateFields = {};
    if (isLocked !== undefined) updateFields.isLocked = isLocked;
    if (isActive !== undefined) updateFields.isActive = isActive;

    return await Chat.findByIdAndUpdate(
      chatId,
      { $set: updateFields },
      { new: true }
    );
  },
  
  // ==========================================
  // 🔥 NEW: Group Administration & Hard Deletion
  // ==========================================

  updateParticipantRole: async (chatId, userId, newRole) => {
    // Uses the Mongoose positional operator ($) to find the exact user in the array 
    // and ONLY update their role, leaving their joinedAt timestamp intact.
    return await Chat.findOneAndUpdate(
      { _id: chatId, "participants.userId": userId },
      { $set: { "participants.$.role": newRole } },
      { new: true }
    );
  },

  deleteChatById: async (chatId) => {
    // Permanent database deletion. Used when a creator destroys a group, 
    // or an admin wipes a chat completely from the system.
    return await Chat.findByIdAndDelete(chatId);
  }
};

module.exports = ChatRepository;