const UserMapper = require("./userMapper");
const dateHelpers = require("../utils/dateHelpers");
const { MESSAGE_TYPES } = require("../constants");

const MessageMapper = {
  toMessageResponse: (message) => {
    if (!message) return null;

    // Check if the sender is populated or just an ID
    const isSenderPopulated = message.sender && message.sender._id;

    // ==========================================
    // EXISTING LOGIC (PRESERVED)
    // ==========================================
    const response = {
      id: message._id.toString(),
      targetId: message.targetId.toString(),
      targetModel: message.targetModel, // "Chat" or "Group"
      
      senderId: isSenderPopulated ? message.sender._id.toString() : message.sender.toString(),
      sender: isSenderPopulated ? UserMapper.toUserResponse(message.sender) : undefined,
      
      type: message.type,
      content: message.content,
      isEncrypted: Boolean(message.isEncrypted),
      encryptionVersion: message.encryptionVersion || 1,
      ciphertext: message.ciphertext || null,
      iv: message.iv || null,
      senderKeyId: message.senderKeyId || null,
      mediaIv: message.mediaIv || null,
      originalMimeType: message.originalMimeType || null,
      originalFileName: message.originalFileName || null,
      originalSize: typeof message.originalSize === "number" ? message.originalSize : null,
      mediaUrl: message.mediaUrl || null,
      isEdited: message.isEdited,
      createdAt: message.createdAt,
      sentTimeAgo: message.createdAt ? dateHelpers.timeSince(message.createdAt) : "just now",

      // ==========================================
      // 🔥 NEW: Phase 1 (Core Chat Features)
      // ==========================================
      status: message.status || { sent: true, delivered: false, seen: false },
      readBy: message.readBy || [],
      deliveredTo: message.deliveredTo || [],
      seenBy: message.seenBy || [],
      
      // Handle replyTo whether it's populated or just an ObjectId
      replyTo: message.replyTo ? (message.replyTo._id ? message.replyTo._id.toString() : message.replyTo.toString()) : null,
      forwardedFrom: message.forwardedFrom ? message.forwardedFrom.toString() : null,
      
      editedAt: message.editedAt || null,
      deletedForEveryone: message.deletedForEveryone || false,

      // ==========================================
      // 🔥 NEW: Phase 2 (Rich Media & Interactions)
      // ==========================================
      mediaDetails: message.mediaDetails || null,
      attachments: message.attachments || [],
      reactions: message.reactions || [],
      mentions: message.mentions || [],
      pinned: message.pinned || false,
      starredBy: message.starredBy || [], // 🔥 NEW: Added to support starMessage feature

      // ==========================================
      // 🔥 NEW: Phase 3 (Advanced Payloads)
      // ==========================================
      location: message.location || null,
      contact: message.contact || null,
      poll: message.poll || null,
      isDisappearing: message.isDisappearing || false,
      // 🔥 NEW: Send the exact expiration date to the frontend for the countdown timer
      expiresAt: message.expiresAt || null,
    };

    // 🔥 SECURITY/ENTERPRISE FIX: Tombstoning
    // If the message is deleted, NEVER expose the original content to the network
    if (response.deletedForEveryone) {
      response.content = "This message was deleted";
      response.ciphertext = null;
      response.iv = null;
      response.mediaIv = null;
      response.originalMimeType = null;
      response.originalFileName = null;
      response.originalSize = null;
      response.mediaUrl = null;
      response.mediaDetails = null;
      response.attachments = [];
      response.location = null;
      response.contact = null;
      response.poll = null;
    }

    return response;
  },

  // Used to show the preview snippet in the inbox sidebar
  toPreviewResponse: (message) => {
    if (!message) return null;

    // 🔥 Fix: Account for populated sender in the preview as well to prevent bugs
    const senderId = message.sender && message.sender._id ? message.sender._id.toString() : message.sender.toString();
    
    let previewContent =
      message.type === MESSAGE_TYPES.TEXT
        ? message.isEncrypted && !message.content
          ? "Encrypted message"
          : message.content
        : `Sent a ${message.type}`;
    
    // Respect the deleted status in the inbox preview
    if (message.deletedForEveryone) {
      previewContent = "This message was deleted";
    }

    return {
      id: message._id.toString(),
      content: previewContent,
      isEncrypted: Boolean(message.isEncrypted),
      encryptionVersion: message.encryptionVersion || 1,
      ciphertext: message.deletedForEveryone ? null : message.ciphertext || null,
      iv: message.deletedForEveryone ? null : message.iv || null,
      senderKeyId: message.senderKeyId || null,
      createdAt: message.createdAt,
      sentTimeAgo: message.createdAt ? dateHelpers.timeSince(message.createdAt) : "just now",
      senderId: senderId,
      
      // 🔥 Phase 1 Addition: Required so your inbox list can show the checkmarks (✓, ✓✓, blue ✓✓)
      status: message.status || { sent: true, delivered: false, seen: false },
      
      // Phase 3 Addition: Required so the inbox can show a little clock icon for expiring chats
      isDisappearing: message.isDisappearing || false
    };
  },
};

module.exports = MessageMapper;