const { MESSAGE_TYPES } = require("../constants");

/**
 * DTO for handling dynamic messages (Chat OR Group).
 * Safely extracts only the permitted fields from the request body.
 */
const MessageDTO = {
  toSendMessage: (body, currentUserId) => ({
    // ==========================================
    // EXISTING LOGIC (PRESERVED)
    // ==========================================
    sender: currentUserId,
    
    // Dynamic Reference routing
    targetId: body.targetId,
    targetModel: body.targetModel, // Must strictly be "Chat" or "Group"
    
    type: body.type || MESSAGE_TYPES.TEXT,
    content: body.isEncrypted ? "" : body.content,
    isEncrypted: Boolean(body.isEncrypted),
    encryptionVersion: body.encryptionVersion || 1,
    ciphertext: body.isEncrypted ? body.ciphertext : null,
    iv: body.isEncrypted ? body.iv : null,
    senderKeyId: body.senderKeyId || null,
    mediaIv: body.isEncrypted ? (body.mediaIv || null) : null,
    originalMimeType: body.originalMimeType || null,
    originalFileName: body.originalFileName || null,
    originalSize: typeof body.originalSize === "number" ? body.originalSize : null,
    mediaUrl: body.mediaUrl,

    // ==========================================
    // 🔥 NEW: Phase 1, 2, & 3 Fields
    // ==========================================
    
    // Phase 1: Context & Threading
    replyTo: body.replyTo || null,
    forwardedFrom: body.forwardedFrom || null,

    // Phase 2: Rich Media & Tags
    mentions: body.mentions || [],
    attachments: body.attachments || [],
    mediaDetails: body.mediaDetails || null, // Kept for backward compatibility

    // Phase 3: Advanced Payloads
    location: body.location || null,
    contact: body.contact || null,
    poll: body.poll
      ? {
          question: body.poll.question,
          options: Array.isArray(body.poll.options)
            ? body.poll.options.map((opt) =>
                typeof opt === "string"
                  ? { option: opt, votes: [] }
                  : { option: opt.option, votes: Array.isArray(opt.votes) ? opt.votes : [] }
              )
            : [],
        }
      : null,
    
    // Phase 3: Self-Destruct
    isDisappearing: body.isDisappearing || false,
    
    // Calculate the expiration time immediately if it's a disappearing message (e.g., 24 hours)
    expiresAt: body.isDisappearing && body.expiresIn 
      ? new Date(Date.now() + body.expiresIn * 60 * 60 * 1000) 
      : null
  }),

  toEditMessage: (body) => ({
    // ==========================================
    // EXISTING LOGIC (PRESERVED)
    // ==========================================
    content: body.isEncrypted ? "" : body.content,
    isEncrypted: Boolean(body.isEncrypted),
    encryptionVersion: body.encryptionVersion || 1,
    ciphertext: body.isEncrypted ? body.ciphertext : null,
    iv: body.isEncrypted ? body.iv : null,
    senderKeyId: body.senderKeyId || null,
    isEdited: true,

    // 🔥 NEW: Record exactly when it was edited (Phase 1 Spec)
    editedAt: new Date()
  }),

  // 🔥 NEW: DTO for Soft Deletes (Phase 1 Spec)
  toDeleteMessage: (body) => ({
    deletedForEveryone: body.deletedForEveryone || false,
  }),

  // 🔥 NEW: DTO for Reactions (Phase 1 & 2 Spec)
  toReactMessage: (body) => ({
    emoji: body.emoji
  }),

  // 🔥 NEW: DTO for Pinning (Phase 2 Spec)
  toPinMessage: (body) => ({
    pinned: body.pinned
  }),
  // ==========================================
  // 🔥 ADDED: Phase 2 Updates for Controller Sync
  // ==========================================

  // Extract the boolean for starring/unstarring
  toStarMessage: (body) => ({
    starred: body.starred
  }),

  // Extract the specific emoji the user wants to remove
  toRemoveReaction: (body) => ({
    emoji: body.emoji
  })
};

module.exports = MessageDTO;