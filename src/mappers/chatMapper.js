const UserMapper = require("./userMapper");
const MessageMapper = require("./messageMapper");
const dateHelpers = require("../utils/dateHelpers");

const ChatMapper = {
  toInboxResponse: (chat, currentUserId) => {
    if (!chat) return null;

    // 🔥 UPGRADED: Dynamically detect if it's a group chat using our new model structure
    // (Checks both string and constant formats just to be perfectly safe)
    const isGroup = chat.chatType === "group" || chat.chatType === "GROUP" || chat.isGroupChat === true;

    // 🔥 PRESERVED EXISTING LOGIC: Find the other person in this 1-on-1 chat
    let otherParticipant = null;
    if (!isGroup) {
      // Safely handles both old array structure (p._id) and our new nested structure (p.userId._id)
      const participantRecord = chat.participants.find((p) => {
        const pId = p.userId?._id || p.userId || p._id;
        return pId.toString() !== currentUserId.toString();
      });

      // Extract the actual user object
      if (participantRecord) {
        otherParticipant = participantRecord.userId || participantRecord;
      }
    }

    // 🔥 NEW: Safely extract unread count from our Mongoose Map upgrade
    const userUnreadCount = chat.unreadCounts instanceof Map 
      ? chat.unreadCounts.get(currentUserId.toString()) 
      : chat.unreadCounts?.[currentUserId.toString()];

    return {
      id: chat._id.toString(),
      // 🔥 UPGRADED: No longer hardcoded to false
      isGroupChat: isGroup, 
      groupId: chat.groupId ? chat.groupId.toString() : null,
      
      // Frontend uses this to render the sidebar item
      // 🔥 UPGRADED: If it's a group, use chatName metadata. If direct, keep your exact existing logic.
      name: isGroup 
        ? (chat.metadata?.chatName || "Unknown Group") 
        : (otherParticipant ? `${otherParticipant.firstName || ''} ${otherParticipant.lastName || ''}`.trim() || otherParticipant.name : "Unknown User"),
      
      avatar: isGroup 
        ? (chat.metadata?.chatAvatar || null) 
        : (otherParticipant ? otherParticipant.avatar : null),
      
      // Keep existing direct participant mapping for backwards compatibility
      participantId: otherParticipant ? (otherParticipant._id || otherParticipant).toString() : null,
      
      // ==========================================
      // 🔥 NEW: Mapped fields from our recent Chat.js model updates
      // ==========================================
      description: chat.metadata?.chatDescription || "",
      unreadCount: userUnreadCount || 0,
      isPinned: chat.pinnedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isMuted: chat.mutedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isArchived: chat.archivedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isBlocked: chat.blockedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isLocked: chat.isLocked || false,
      isActive: chat.isActive ?? true,
      
      // Only include last message if one exists, using your exact existing MessageMapper
      lastMessage: chat.lastMessage ? MessageMapper.toPreviewResponse(chat.lastMessage) : null,
      lastMessageSender: chat.lastMessageSender ? chat.lastMessageSender.toString() : null,
      updatedAt: chat.updatedAt,
      // 🔥 ADDED: Relative time formatting using your dateHelpers
      lastUpdatedTimeAgo: chat.updatedAt ? dateHelpers.timeSince(chat.updatedAt) : "just now"
    };
  },

  // 🔥 NEW: Added a detailed response mapper for when a user clicks "Group Info"
  toChatDetailsResponse: (chat, currentUserId) => {
    const inboxData = ChatMapper.toInboxResponse(chat, currentUserId);
    if (!inboxData) return null;

    return {
      ...inboxData,
      createdBy: chat.createdBy ? chat.createdBy.toString() : null,
      // 🔥 REFACTORED: Reused mapParticipants here to keep logic identical but avoid duplicate code
      participants: ChatMapper.mapParticipants(chat.participants, chat.createdAt)
    };
  },

  // ==========================================
  // 🔥 NEW: Teacher's Required Mapper Functions
  // ==========================================

  /**
   * mapParticipants()
   * Isolates the participant mapping logic as requested by the strategy.
   */
  // 🔥 ADDED defaultJoinedAt parameter to preserve your existing fallback logic
  mapParticipants: (participants, defaultJoinedAt = null) => {
    if (!participants || !Array.isArray(participants)) return [];
    
    return participants.map(p => {
      // Handle populated vs unpopulated user objects safely
      const userObj = p.userId || p; 
      return {
        id: (userObj._id || userObj).toString(),
        name: `${userObj.firstName || ''} ${userObj.lastName || ''}`.trim() || userObj.name || "Unknown",
        avatar: userObj.avatar || null,
        role: p.role || "MEMBER",
        joinedAt: p.joinedAt || defaultJoinedAt,
        // 🔥 ADDED: Human readable joined time
        joinedTimeAgo: (p.joinedAt || defaultJoinedAt) ? dateHelpers.timeSince(p.joinedAt || defaultJoinedAt) : null
      };
    });
  },

  /**
   * mapChat()
   * The primary mapper requested by the teacher. Wraps our detailed logic.
   */
  mapChat: (chat, currentUserId) => {
    if (!chat) return null;
    
    // Use our existing detailed mapper, but inject the isolated mapParticipants logic
    const baseResponse = ChatMapper.toChatDetailsResponse(chat, currentUserId);
    if (!baseResponse) return null;

    // Override with the strictly mapped participants array
    // 🔥 PASSED chat.createdAt to match your exact existing fallback logic
    baseResponse.participants = ChatMapper.mapParticipants(chat.participants, chat.createdAt);
    
    return baseResponse;
  },

  /**
   * mapChatList()
   * Maps an array of chats (used for fetching the inbox/sidebar).
   */
  mapChatList: (chats, currentUserId) => {
    if (!chats || !Array.isArray(chats)) return [];
    
    // We use toInboxResponse here because list views shouldn't load heavy participant arrays
    return chats.map(chat => ChatMapper.toInboxResponse(chat, currentUserId));
  }
};

module.exports = ChatMapper;