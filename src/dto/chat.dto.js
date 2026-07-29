const { ROLES, APP_CONSTANTS } = require("../constants");

/**
 * Data Transfer Objects (DTO) for formatting Chat payloads before they hit the database.
 */
const ChatDTO = {
  // ==========================================
  // 🔥 EXISTING LOGIC PRESERVED & UPGRADED: 1-on-1 Direct Chats
  // ==========================================
  toCreateChat: (body, currentUserId) => {
    // Generate the unique direct chat key (Sorted alphabetically: userAid_userBid)
    // Ensures we only ever create ONE direct chat between these two specific users
    const sortedIds = [currentUserId.toString(), body.targetUserId.toString()].sort();

    return {
      chatType: APP_CONSTANTS.CHAT.TYPES.DIRECT,
      // Ensures a 1-on-1 chat only ever has the current user and the target user
      participants: [
        { userId: currentUserId, role: ROLES.GROUP.MEMBER },
        { userId: body.targetUserId, role: ROLES.GROUP.MEMBER }
      ],
      metadata: {
        directChatKey: `${sortedIds[0]}_${sortedIds[1]}`
      },
      // 🔥 NEW: Explicitly initialize unread counts to 0 to prevent NaN bugs later
      unreadCounts: {
        [currentUserId.toString()]: 0,
        [body.targetUserId.toString()]: 0
      }
    };
  },

  // ==========================================
  // 🔥 NEW: Group Chats (As per teacher's validation schema)
  // ==========================================
  toCreateGroupChat: (body, currentUserId) => {
    // 1. 🔥 NEW: Deduplicate the incoming array to prevent DB corruption
    const uniqueMembers = [...new Set(body.members.map((id) => id.toString()))];

    // 2. 🔥 FIXED: Filter out the current user just in case the frontend sent them in the array
    const filteredMembers = uniqueMembers.filter(
      (id) => id !== currentUserId.toString()
    );

    // 3. Map the invited members array to the correct database object structure
    const participants = filteredMembers.map((id) => ({
      userId: id,
      role: ROLES.GROUP.MEMBER
    }));

    // 4. Automatically push the current user (the creator) into the chat as a CREATOR
    participants.push({
      userId: currentUserId,
      role: ROLES.GROUP.CREATOR
    });

    // 5. 🔥 NEW: Build the unreadCounts map dynamically for all members
    const unreadCounts = {};
    participants.forEach((p) => {
      unreadCounts[p.userId.toString()] = 0;
    });

    return {
      chatType: APP_CONSTANTS.CHAT.TYPES.GROUP,
      createdBy: currentUserId,
      participants,
      unreadCounts, // Injects the { "userAid": 0, "userBid": 0 } map
      metadata: {
        chatName: body.name,
        ...(body.description && { chatDescription: body.description }),
        ...(body.avatar && { chatAvatar: body.avatar })
      }
    };
  },

  // ==========================================
  // 🔥 NEW: RESPONSE DTOs (Database -> Frontend)
  // ==========================================

  /**
   * Formats a single chat document for the frontend UI.
   * Resolves the correct chat name/avatar based on chat type.
   */
  toChatResponse: (chat, currentUserId) => {
    const isGroup = chat.chatType === APP_CONSTANTS.CHAT.TYPES.GROUP;
    let chatName = chat.metadata?.chatName || "";
    let chatAvatar = chat.metadata?.chatAvatar || "";
    let chatDescription = chat.metadata?.chatDescription || "";

    // If it's a Direct Chat, the name/avatar should be the OTHER user's profile info
    if (!isGroup) {
      const otherUser = chat.participants.find(
        (p) => p.userId._id?.toString() !== currentUserId.toString()
      )?.userId;
      
      if (otherUser) {
        chatName = otherUser.name || "Unknown User";
        chatAvatar = otherUser.avatar || "";
      }
    }

    // Safely extract unread count from Mongoose Map
    const userUnreadCount = chat.unreadCounts instanceof Map 
      ? chat.unreadCounts.get(currentUserId.toString()) 
      : chat.unreadCounts?.[currentUserId.toString()];

    return {
      _id: chat._id,
      chatType: chat.chatType,
      name: chatName,
      avatar: chatAvatar,
      description: chatDescription,
      isGroupChat: isGroup,
      
      // 🔥 NEW: Pass the original creator's ID
      createdBy: chat.createdBy || null,
      
      // 🔥 NEW: Global states to disable UI inputs if needed
      isLocked: chat.isLocked || false,
      isActive: chat.isActive ?? true,
      
      // Flags for the current user's UI state
      unreadCount: userUnreadCount || 0,
      isPinned: chat.pinnedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isMuted: chat.mutedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      
      // 🔥 NEW: Added missing flags for UI state based on Chat.js model updates
      isArchived: chat.archivedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      isBlocked: chat.blockedBy?.some(id => id.toString() === currentUserId.toString()) || false,
      
      lastMessage: chat.lastMessage || null,
      lastMessageAt: chat.lastMessageAt,
      // 🔥 NEW: Tell the frontend WHO sent the last message
      lastMessageSender: chat.lastMessageSender || null,
      
      // Map participants to clean objects
      participants: chat.participants.map(p => ({
        _id: p.userId._id || p.userId,
        name: p.userId.name,
        avatar: p.userId.avatar,
        role: p.role,
        // 🔥 NEW: Tell the frontend when this user joined
        joinedAt: p.joinedAt
      }))
    };
  },

  /**
   * Formats an array of chats (used for the sidebar/inbox view).
   */
  toChatListResponse: (chats, currentUserId) => {
    return chats.map((chat) => ChatDTO.toChatResponse(chat, currentUserId));
  },

  /**
   * A lightweight summary used for socket events or quick lookups.
   * Strips out heavy nested objects like full participant arrays.
   */
  toChatSummaryResponse: (chat, currentUserId) => {
    const fullResponse = ChatDTO.toChatResponse(chat, currentUserId);
    
    return {
      _id: fullResponse._id,
      chatType: fullResponse.chatType,
      name: fullResponse.name,
      avatar: fullResponse.avatar,
      unreadCount: fullResponse.unreadCount,
      lastMessageAt: fullResponse.lastMessageAt,
      // 🔥 NEW: Also include the sender in the lightweight summary
      lastMessageSender: fullResponse.lastMessageSender
    };
  }
};

module.exports = ChatDTO;