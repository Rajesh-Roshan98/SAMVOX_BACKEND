const Message = require("../models/Message"); // 🔥 NEW: Imported Message model for the bulk update query
const MessageRepository = require("../repositories/messageRepository");
const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const SettingsRepository = require("../repositories/settingsRepository");
const UserRepository = require("../repositories/userRepository");
const AccessControl = require("../permissions/accessControl");
const eventBus = require("../events/eventBus");

// 🔥 NEW IMPORTS: Bringing in the enterprise layers you just perfected!
const CacheService = require("./cacheService");
const MessageMapper = require("../mappers/messageMapper");
const MessageDTO = require("../dto/message.dto");
const ChatDTO = require("../dto/chat.dto");
const logger = require("../config/loggerConfig");

// 🔥 UPGRADE: Imported robust error handling tools AND ERROR_CODES
const ApiError = require("../utils/ApiError");
const { EVENT_CONSTANTS, APP_CONSTANTS, STATUS_CODES, ERROR_CODES, MESSAGE_PERMISSIONS, MESSAGE_STATUS, API_MESSAGES, JOBS } = require("../constants");
const { mediaQueue } = require("../queues/mediaQueue");
const { extractMessageMedia } = require("../utils/mediaExtractor");

// Only allow server-generated Cloudinary publicIds inside SAMVOX folders
const sanitizeOwnedPublicId = (publicId) => {
  if (!publicId || typeof publicId !== "string") return undefined;
  const trimmed = publicId.trim();
  return /^samvox\/(attachments|avatars|covers|voice_notes|group_avatars|documents)\/[a-zA-Z0-9_-]+$/.test(trimmed)
    ? trimmed
    : undefined;
};

const MessageService = {
  _assertMessageTargetAccess: async (message, userId) => {
    const uid = userId?.toString();
    if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
      const group = await GroupRepository.findById(message.targetId);
      if (!group || !AccessControl.getGroupRole(group, uid)) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
      return group;
    }
    const chat = await ChatRepository.findChatById(message.targetId);
    if (!chat || !chat.participants.some((p) => (p.userId?._id || p.userId || p).toString() === uid)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
    }
    return chat;
  },

  sendMessage: async (messageData) => {
    // 1. Validate Target Exists
    let target;
    if (messageData.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
      // 🔥 ARCHITECTURE FIX: Clearly separate User ID from Chat ID
      // At this stage, the incoming targetId is either the receiver's User ID or an existing Chat ID
      const receiverId = messageData.targetId; 
      let chatId;

      target = await ChatRepository.findDirectChat(
        messageData.sender,
        receiverId,
      );
      // Auto-create 1-on-1 chat if it doesn't exist yet (with block & privacy enforcement)
      if (!target) {
        const existingChat = await ChatRepository.findChatById(receiverId);
        if (existingChat) {
          target = existingChat;
        } else {
          if (receiverId.toString() === messageData.sender.toString()) {
            throw new ApiError(STATUS_CODES.BAD_REQUEST, "Cannot start a direct chat with yourself.", [], ERROR_CODES.CHAT_002);
          }
          const [senderUser, receiverUser, receiverSettings] = await Promise.all([
            UserRepository.findById(messageData.sender),
            UserRepository.findById(receiverId),
            SettingsRepository.findByUserId(receiverId),
          ]);
          if (!receiverUser || receiverUser.isDeleted || receiverUser.isActive === false) {
            throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
          }
          const messageRequests = receiverSettings?.privacy?.messageRequests;
          if (messageRequests === "nobody") {
            throw new ApiError(STATUS_CODES.FORBIDDEN, "This user is not accepting new message requests.", [], ERROR_CODES.MESSAGE_002);
          }
          if (messageRequests === "contacts") {
            const isSenderInContacts = await UserRepository.isContact(receiverId, messageData.sender);
            if (!isSenderInContacts) {
              throw new ApiError(STATUS_CODES.FORBIDDEN, "This user only accepts new messages from their contacts.", [], ERROR_CODES.MESSAGE_002);
            }
          }
          const chatPayload = ChatDTO.toCreateChat({ targetUserId: receiverId }, messageData.sender);
          target = await ChatRepository.createChat(chatPayload);
        }
      }

      // Explicitly define the Chat ID
      chatId = target._id;

      // ==========================================
      // 🔥 ACTIVATED SUGGESTION 8: THE "SNEAKY SENDER" CHECK 
      // ==========================================
      // Verify the sender is actually in the participants array.
      // This prevents a hacker from sending an attachment URL to a private chat they aren't part of!
      if (target && !target.participants.some(p => (p.userId?._id || p.userId || p).toString() === messageData.sender.toString())) {
        // 🔥 UPGRADED: Added MESSAGE_002
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }

      // Enforce block list on BOTH new and existing 1:1 chats
      const otherParticipant = target.participants.find(
        (p) => (p.userId?._id || p.userId || p).toString() !== messageData.sender.toString()
      );
      const otherUserId = (otherParticipant?.userId?._id || otherParticipant?.userId || otherParticipant)?.toString();
      if (otherUserId) {
        const [senderDoc, otherDoc] = await Promise.all([
          UserRepository.findById(messageData.sender),
          UserRepository.findById(otherUserId),
        ]);
        const isBlocked =
          senderDoc?.blockedUsers?.some((id) => id.toString() === otherUserId) ||
          otherDoc?.blockedUsers?.some((id) => id.toString() === messageData.sender.toString());
        if (isBlocked) {
          throw new ApiError(STATUS_CODES.FORBIDDEN, "Messaging is blocked between these users.", [], ERROR_CODES.MESSAGE_002);
        }
      }

      // Finally, ensure the DB payload strictly uses the Chat ID
      messageData.targetId = chatId;

    } else {
      target = await GroupRepository.findById(messageData.targetId);
      if (!target) {
        const groupChat = await ChatRepository.findChatById(messageData.targetId);
        if (groupChat?.groupId) {
          target = await GroupRepository.findById(groupChat.groupId);
          if (target) messageData.targetId = target._id;
        }
      }
      if (!target) {
        // 🔥 UPGRADED: Added MESSAGE_001
        throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
      }

      // Ensure sender is actually a member of the group
      const senderRole = AccessControl.getGroupRole(target, messageData.sender);
      if (!senderRole) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
      if (target.allowMemberSendMessages === false && senderRole === "member") {
        throw new ApiError(STATUS_CODES.FORBIDDEN, "Only admins can send messages in this group.", [], ERROR_CODES.MESSAGE_003);
      }
    }

    // Verify both folder format AND that messageData.sender actually uploaded this publicId
    if (Array.isArray(messageData.attachments)) {
      messageData.attachments = await Promise.all(
        messageData.attachments.map(async (att) => {
          const validFormatId = sanitizeOwnedPublicId(att.publicId);
          const isOwner = validFormatId
            ? await CacheService.verifyUploadOwner(validFormatId, messageData.sender)
            : false;
          return {
            ...att,
            publicId: isOwner ? validFormatId : undefined,
          };
        })
      );
    }
    if (messageData.mediaDetails?.publicId) {
      const validFormatId = sanitizeOwnedPublicId(messageData.mediaDetails.publicId);
      const isOwner = validFormatId
        ? await CacheService.verifyUploadOwner(validFormatId, messageData.sender)
        : false;
      messageData.mediaDetails = {
        ...messageData.mediaDetails,
        publicId: isOwner ? validFormatId : undefined,
      };
    }

    const securePayload = MessageDTO.toSendMessage(messageData, messageData.sender);

    // 2. Save Message to DB using the sanitized payload
    const newMessage = await MessageRepository.createMessage(securePayload);

    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(newMessage.targetId);

    // 🔥 CONSTANTS WIRED IN: Log the clean status
    logger.info(`[MessageService] Message ${newMessage._id} processed and marked as ${MESSAGE_STATUS.SENT}`);

    // 3. Fire Background Events (Updates lastMessage, triggers Sockets and Push Notifications)
    // 🔥 UPDATED: Replaced magic string with your official EVENT_CONSTANTS
    eventBus.emit(EVENT_CONSTANTS.MESSAGE.NEW, newMessage);

    // Return the mapped response to ensure no sensitive DB info leaks
    return MessageMapper.toMessageResponse(newMessage);
  },

  deleteMessage: async (messageId, currentUser) => {
    // Fetch message first to verify existence and extract media
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // Entity-level check: Are they the sender or a System Admin?
    if (!AccessControl.canModifyMessage(message, currentUser)) {
      throw new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.MISSING_PERMISSION(MESSAGE_PERMISSIONS.ACTIONS.DELETE_FOR_ALL), 
        [], 
        ERROR_CODES.MESSAGE_003
      );
    }

    // 1. Collect media BEFORE deleting from DB
    const mediaFiles = extractMessageMedia(message);

    // 2. Perform DB deletion
    await MessageRepository.deleteMessage(messageId);

    // 3. Clear cache and log
    await CacheService.clearChatCacheO1(message.targetId);
    logger.info(`[MessageService] Message ${messageId} permanently deleted from DB`);

    // 4. Enqueue media deletion AFTER confirmed DB deletion
    if (mediaFiles.length === 1) {
      logger.info(`🗑️ Queueing single media deletion for message ${messageId}: ${mediaFiles[0].publicId}`);
      mediaQueue.add(JOBS.DELETE_MEDIA, mediaFiles[0]).catch(err => {
        logger.error(`❌ Failed to enqueue media deletion for message ${messageId}: ${err.message}`);
      });
    } else if (mediaFiles.length > 1) {
      logger.info(`🗑️ Queueing bulk media deletion (${mediaFiles.length} files) for message ${messageId}`);
      mediaQueue.add(JOBS.DELETE_BULK_MEDIA, { files: mediaFiles }).catch(err => {
        logger.error(`❌ Failed to enqueue bulk media deletion for message ${messageId}: ${err.message}`);
      });
    }

    // Tell connected clients to remove the bubble from the screen
    eventBus.emit(EVENT_CONSTANTS.MESSAGE.DELETED, {
      messageId,
      targetId: message.targetId,
      deletedForEveryone: true
    });

    return true;
  },

  // ==========================================
  // 🔥 NEW: Message Module Upgrades (Phases 1, 2, & 3)
  // ==========================================

  // --- Phase 1: High-Performance Paginated Fetching ---
  getMessages: async (
    targetId,
    page = APP_CONSTANTS.DEFAULT_PAGE,
    limit = APP_CONSTANTS.CHAT.MESSAGES_PAGE_LIMIT,
    currentUser
  ) => {
    // 🔥 FIX 1: User ID Normalization
    const userId = currentUser._id || currentUser.userId;

    // 🔥 FIX 2: Security Validation (IDOR Protection)
    let isAuthorized = false;
    const chat = await ChatRepository.findChatById(targetId);
    if (chat && chat.participants.some(p => (p.userId?._id || p.userId || p).toString() === userId.toString())) {
      isAuthorized = true;
    } else {
      const group = await GroupRepository.findById(targetId);
      if (group && AccessControl.getGroupRole(group, userId)) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      throw new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.CHAT_ACCESS_DENIED, 
        [], 
        ERROR_CODES.MESSAGE_002
      );
    }

    // Include chat version counter + userId so clearChatCacheO1 invalidates all users' cached pages immediately
    const cacheVer = await CacheService.getChatCacheVersion(targetId);
    const scopedCacheId = `${targetId}:v${cacheVer}:u:${userId.toString()}`;

    // 1. Try to get it from Redis first (Lightning fast ⚡)
    const cachedMessages = await CacheService.getChatMessageCache(scopedCacheId, page, limit);
    if (cachedMessages) {
      return cachedMessages;
    }

    // 2. If not in cache, hit the Database
    const messages = await MessageRepository.getMessagesByTarget(targetId, page, limit, userId);
    const formattedMessages = messages.map(msg => MessageMapper.toMessageResponse(msg));

    // 🔥 ADDED: Fetch total document count for pagination metadata
    const totalItems = await Message.countDocuments({
      targetId,
      deletedForUsers: { $ne: userId },
    });

    const result = {
      data: formattedMessages,
      totalItems: totalItems
    };

    // 3. Save to user-scoped cache
    await CacheService.setChatMessageCache(scopedCacheId, page, limit, result);

    return result;
  },

  // 🔥 NEW: Fetch Single Message (Controller Requirement)
  getMessageById: async (messageId, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // 🔥 SECURITY FIX (ISSUE 2): IDOR Validation
    let target;
    if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
      target = await GroupRepository.findById(message.targetId);
      if (!target || !AccessControl.getGroupRole(target, currentUser._id)) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
    } else if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
      target = await ChatRepository.findChatById(message.targetId);
      if (!target || !target.participants.some(p => (p.userId?._id || p.userId || p).toString() === currentUser._id.toString())) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
    }

    return MessageMapper.toMessageResponse(message);
  },

  // --- Phase 1: Editing & Soft Deletes ---
  editMessage: async (messageId, content, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      // 🔥 UPGRADED: Added MESSAGE_001
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // 🔥 NEW SECURITY: Cannot edit a message that has already been deleted
    if (message.deletedForEveryone || message.isDeleted) {
      throw new ApiError(STATUS_CODES.CONFLICT, API_MESSAGES.DELETED_MESSAGE_EDIT_ERROR, [], ERROR_CODES.MESSAGE_004);
    }

    // Only the exact sender can edit their own message
    if (message.sender._id.toString() !== currentUser._id.toString()) {
      // 🔥 CONSTANTS WIRED IN
      throw new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.MISSING_PERMISSION(MESSAGE_PERMISSIONS.ACTIONS.EDIT), 
        [], 
        ERROR_CODES.MESSAGE_003
      );
    }

    // 🔥 DTO WIRED IN
    const sanitizedEdit = MessageDTO.toEditMessage({ content });

    const updatedMessage = await MessageRepository.updateMessageContent(messageId, sanitizedEdit.content, sanitizedEdit.editedAt);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    // 🔥 CONSTANTS WIRED IN
    logger.info(`[MessageService] Message ${messageId} marked as ${MESSAGE_STATUS.EDITED}`);

    // Triggers Sockets to update the UI globally
    eventBus.emit(EVENT_CONSTANTS.MESSAGE.EDITED, {
      messageId,
      targetId: message.targetId,
      content: sanitizedEdit.content,
      editedAt: updatedMessage.editedAt
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  softDeleteMessage: async (messageId, deletedForEveryone, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // Verify caller belongs to this chat or group before allowing "Delete for Me" or "Delete for Everyone"
    await MessageService._assertMessageTargetAccess(message, currentUser._id);

    const sanitizedDelete = MessageDTO.toDeleteMessage({ deletedForEveryone });

    if (sanitizedDelete.deletedForEveryone && message.sender._id.toString() !== currentUser._id.toString()) {
      throw new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.MISSING_PERMISSION(MESSAGE_PERMISSIONS.ACTIONS.DELETE_FOR_ALL), 
        [], 
        ERROR_CODES.MESSAGE_003
      );
    }

    // Delete-for-Me: Only hide for this user; DO NOT delete Cloudinary media!
    if (!sanitizedDelete.deletedForEveryone) {
      const updatedMessage = await MessageRepository.softDeleteMessage(messageId, false, currentUser._id);
      await CacheService.clearChatCacheO1(message.targetId);
      logger.info(`[MessageService] Message ${messageId} deleted for user ${currentUser._id}`);
      return MessageMapper.toMessageResponse(updatedMessage);
    }

    // Delete-for-Everyone:
    // 1. Collect media BEFORE DB update
    const mediaFiles = extractMessageMedia(message);

    // 2. Perform DB update (tombstones message and clears media references)
    const updatedMessage = await MessageRepository.softDeleteMessage(messageId, true, currentUser._id);
    
    // 3. Clear cache and log
    await CacheService.clearChatCacheO1(message.targetId);
    logger.info(`[MessageService] Message ${messageId} marked as ${MESSAGE_STATUS.DELETED} for everyone`);

    // 4. Enqueue media deletion AFTER confirmed DB update
    if (mediaFiles.length === 1) {
      logger.info(`🗑️ Queueing single media deletion for message ${messageId}: ${mediaFiles[0].publicId}`);
      mediaQueue.add(JOBS.DELETE_MEDIA, mediaFiles[0]).catch(err => {
        logger.error(`❌ Failed to enqueue media deletion for message ${messageId}: ${err.message}`);
      });
    } else if (mediaFiles.length > 1) {
      logger.info(`🗑️ Queueing bulk media deletion (${mediaFiles.length} files) for message ${messageId}`);
      mediaQueue.add(JOBS.DELETE_BULK_MEDIA, { files: mediaFiles }).catch(err => {
        logger.error(`❌ Failed to enqueue bulk media deletion for message ${messageId}: ${err.message}`);
      });
    }

    eventBus.emit(EVENT_CONSTANTS.MESSAGE.DELETED, {
      messageId,
      targetId: message.targetId,
      deletedForEveryone: true
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  // 🔥 NEW: Mark Message as Seen (Controller Requirement)
  markSeen: async (messageId, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // 🔥 SECURITY FIX (ISSUE 3): IDOR Validation
    let target;
    if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
      target = await GroupRepository.findById(message.targetId);
      if (!target || !AccessControl.getGroupRole(target, currentUser._id)) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
    } else if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
      target = await ChatRepository.findChatById(message.targetId);
      if (!target || !target.participants.some(p => (p.userId?._id || p.userId || p).toString() === currentUser._id.toString())) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }
    }

    const userSettings = await SettingsRepository.findByUserId(currentUser._id);
    if (userSettings?.privacy?.readReceipts === false) {
      return MessageMapper.toMessageResponse(message);
    }

    const updatedMessage = await MessageRepository.markMessageAsSeen(messageId, currentUser._id);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    // 🔥 CONSTANTS WIRED IN
    logger.info(`[MessageService] Message ${messageId} marked as ${MESSAGE_STATUS.READ} by user ${currentUser._id}`);

    eventBus.emit(EVENT_CONSTANTS.MESSAGE.SEEN, {
      messageId,
      targetId: message.targetId,
      userId: currentUser._id,
      seenAt: new Date()
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  // 🔥 NEW: Bulk Mark as Read (Fixes the seenHandler crash)
  markAsRead: async (targetId, userId) => {
    try {
      // 🔥 SECURITY FIX (ISSUE 4): Validate Target ID exists and user belongs to it
      let isAuthorized = false;
      
      const chat = await ChatRepository.findChatById(targetId);
      if (chat && chat.participants.some(p => (p.userId?._id || p.userId || p).toString() === userId.toString())) {
        isAuthorized = true;
      } else {
        const group = await GroupRepository.findById(targetId);
        if (group && AccessControl.getGroupRole(group, userId)) {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
      }

      const userSettings = await SettingsRepository.findByUserId(userId);
      if (userSettings?.privacy?.readReceipts === false) {
        return { modifiedCount: 0, skippedByPrivacy: true };
      }

      // Find all messages in this chat where the user is NOT the sender,
      // and the user hasn't already been added to the seenBy array.
      const result = await Message.updateMany(
        {
          targetId: targetId,
          sender: { $ne: userId },
          "seenBy.userId": { $ne: userId } // 🔥 Matches Phase 1 schema exactly
        },
        {
          $addToSet: { 
            readBy: userId, // Keeps your existing logic happy
            seenBy: { userId: userId, seenAt: new Date() } // Powers the Phase 1 UI
          },
          $set: {
            "status.seen": true // Updates the boolean tracker
          }
        }
      );
      
      // 🔥 CONSTANTS WIRED IN
      logger.info(`[MessageService] Bulk messages in chat ${targetId} marked as ${MESSAGE_STATUS.READ} by user ${userId}`);

      return result;
    } catch (error) {
      // 🔥 CRITICAL FIX: If it's already an ApiError (like our 403 above), let it pass through!
      if (error instanceof ApiError) throw error;
      
      // Otherwise, wrap unexpected DB crashes safely
      throw new ApiError(STATUS_CODES.INTERNAL_SERVER_ERROR, API_MESSAGES.DEFAULT_ERROR, [error.message], ERROR_CODES.SYS_000);
    }
  },

  markDelivered: async (messageId, userId) => {
    if (!messageId || !userId) return null;
    try {
      const updated = await Message.findOneAndUpdate(
        {
          _id: messageId,
          sender: { $ne: userId },
          "status.delivered": false,
        },
        {
          $set: { "status.delivered": true },
          $addToSet: { deliveredTo: userId },
        },
        { new: true }
      ).lean();

      if (updated?.targetId) {
        await CacheService.clearChatCacheO1(updated.targetId);
      }
      return updated;
    } catch (error) {
      logger.warn(`[MessageService] markDelivered failed: ${error.message}`);
      return null;
    }
  },

  markPendingAsDelivered: async (userId) => {
    if (!userId) return [];
    try {
      const Chat = require("../models/Chat");
      const [userChats, userGroups] = await Promise.all([
        Chat.find({ "participants.userId": userId }).select("_id").lean(),
        GroupRepository.getUserGroups(userId),
      ]);

      const targetIds = [
        ...(userChats || []).map((c) => c._id),
        ...(userGroups || []).map((g) => g._id || g.id),
      ].filter(Boolean);

      if (targetIds.length === 0) return [];

      const pendingMessages = await Message.find({
        targetId: { $in: targetIds },
        sender: { $ne: userId },
        "status.delivered": false,
      })
        .select("targetId sender")
        .lean();

      if (pendingMessages.length === 0) return [];

      await Message.updateMany(
        {
          targetId: { $in: targetIds },
          sender: { $ne: userId },
          "status.delivered": false,
        },
        {
          $set: { "status.delivered": true },
          $addToSet: { deliveredTo: userId },
        }
      );

      const pairMap = new Map();
      for (const msg of pendingMessages) {
        const tId = msg.targetId?.toString();
        const sId = msg.sender?.toString();
        if (tId && sId) {
          pairMap.set(`${tId}:${sId}`, { targetId: tId, senderId: sId });
        }
      }

      const uniqueTargets = [...new Set(pendingMessages.map((m) => m.targetId?.toString()).filter(Boolean))];
      await Promise.all(uniqueTargets.map((tId) => CacheService.clearChatCacheO1(tId)));

      return Array.from(pairMap.values());
    } catch (error) {
      logger.warn(`[MessageService] markPendingAsDelivered failed: ${error.message}`);
      return [];
    }
  },

  // --- Phase 2: Reactions & Pinning ---
  reactToMessage: async (messageId, emoji, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }
    await MessageService._assertMessageTargetAccess(message, currentUser._id);

    if (message.deletedForEveryone || message.isDeleted) {
      throw new ApiError(STATUS_CODES.CONFLICT, API_MESSAGES.DELETED_MESSAGE_REACT_ERROR, [], ERROR_CODES.MESSAGE_004);
    }

    // 🔥 DTO WIRED IN
    const sanitizedReact = MessageDTO.toReactMessage({ emoji });

    const updatedMessage = await MessageRepository.addReaction(messageId, currentUser._id, sanitizedReact.emoji);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    eventBus.emit(EVENT_CONSTANTS.MESSAGE.REACTION, {
      messageId,
      targetId: message.targetId,
      userId: currentUser._id,
      emoji: sanitizedReact.emoji
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  // 🔥 NEW: Remove Reaction (Controller Requirement)
  removeReaction: async (messageId, emoji, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }
    await MessageService._assertMessageTargetAccess(message, currentUser._id);

    // 🔥 DTO WIRED IN
    const sanitizedData = MessageDTO.toRemoveReaction({ emoji });

    const updatedMessage = await MessageRepository.removeReaction(messageId, currentUser._id, sanitizedData.emoji);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    eventBus.emit(EVENT_CONSTANTS.MESSAGE.REACTION_REMOVED, {
      messageId,
      targetId: message.targetId,
      userId: currentUser._id,
      emoji: sanitizedData.emoji
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  pinMessage: async (messageId, pinned, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      // 🔥 UPGRADED: Added MESSAGE_001
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }

    // 🔥 ARCHITECTURE FIX: Secure Pinning Validation
    let target;
    if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
      target = await GroupRepository.findById(message.targetId);
    } else if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
      target = await ChatRepository.findChatById(message.targetId);
    }

    if (!target || !AccessControl.canPinMessage(target, message.targetModel, currentUser)) {
      // 🔥 CONSTANTS WIRED IN: Explicitly require PIN permission
      throw new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.MISSING_PERMISSION(MESSAGE_PERMISSIONS.ACTIONS.PIN), 
        [], 
        ERROR_CODES.MESSAGE_003
      );
    }

    // 🔥 DTO WIRED IN
    const sanitizedPin = MessageDTO.toPinMessage({ pinned });

    const updatedMessage = await MessageRepository.updatePinStatus(messageId, sanitizedPin.pinned);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  // 🔥 NEW: Star Message (Controller Requirement)
  starMessage: async (messageId, starred, currentUser) => {
    const message = await MessageRepository.getMessageById(messageId);
    if (!message) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.MESSAGE_001);
    }
    await MessageService._assertMessageTargetAccess(message, currentUser._id);

    // 🔥 DTO WIRED IN
    const sanitizedStar = MessageDTO.toStarMessage({ starred });

    const updatedMessage = await MessageRepository.starMessage(messageId, sanitizedStar.starred, currentUser._id);
    
    // 🔥 ARCHITECTURE FIX: Swapped to O(1) Cache Pattern
    await CacheService.clearChatCacheO1(message.targetId);

    eventBus.emit(EVENT_CONSTANTS.MESSAGE.STARRED, {
      messageId,
      targetId: message.targetId,
      userId: currentUser._id,
      starred: sanitizedStar.starred
    });

    return MessageMapper.toMessageResponse(updatedMessage);
  },

  // --- Phase 2 & 3: Advanced Search ---
  // 🔥 ARCHITECTURE FIX: Added targetModel and currentUser to validate access
  searchMessages: async (
    query,
    targetId,
    targetModel,
    currentUser,
    page = APP_CONSTANTS.DEFAULT_PAGE,
    limit = APP_CONSTANTS.DEFAULT_LIMIT
  ) => {
    
    let scopedTargetIds = targetId;

    if (targetId) {
      if (targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
        const group = await GroupRepository.findById(targetId);
        if (!group) {
          throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
        }
        if (!AccessControl.getGroupRole(group, currentUser._id)) {
          throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
        }
      } else {
        const chat = await ChatRepository.findChatById(targetId);
        if (!chat) {
          throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
        }
        if (!chat.participants.some((p) => (p.userId?._id || p.userId || p).toString() === currentUser._id.toString())) {
          throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CHAT_ACCESS_DENIED, [], ERROR_CODES.MESSAGE_002);
        }
      }
    } else {
      const [userChats, userGroups] = await Promise.all([
        ChatRepository.getUserChats(currentUser._id, {}, 0, 500),
        GroupRepository.getUserGroups(currentUser._id),
      ]);
      scopedTargetIds = {
        $in: [
          ...userChats.map((c) => c._id),
          ...userGroups.map((g) => g._id),
        ],
      };
    }

    const [messages, totalItems] = await Promise.all([
      MessageRepository.searchMessages(query, scopedTargetIds, page, limit),
      MessageRepository.countSearchMessages(query, scopedTargetIds),
    ]);
    const formattedMessages = messages.map(msg => MessageMapper.toMessageResponse(msg));

    return {
      data: formattedMessages,
      totalItems: totalItems
    };
  }
};

module.exports = MessageService;