/**
 * General Application Configurations and Limits
 */
const APP_CONSTANTS = Object.freeze({
  // Pagination
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  
  // File Uploads (in Bytes)
  MAX_AVATAR_SIZE: 5 * 1024 * 1024, // 5MB
  MAX_COVER_SIZE: 8 * 1024 * 1024,  // 🔥 NEW: 8MB limit specifically for high-res Profile Banners
  MAX_MEDIA_SIZE: 50 * 1024 * 1024, // 50MB (Used for Phase 2 Videos)
  
  // 🔥 NEW: Phase 1 Chat & Document Upload Limits
  MAX_CHAT_IMAGE_SIZE: 10 * 1024 * 1024, // 10MB
  MAX_DOCUMENT_SIZE: 25 * 1024 * 1024,   // 25MB
  MAX_VOICE_SIZE: 10 * 1024 * 1024,      // 🔥 Added: 10MB limit for Voice Notes
  MAX_MULTIPLE_FILES_COUNT: 10,          // Max files allowed in a single bulk upload request

  AUTH: {
    SALT_ROUNDS: 10,
    OTP_DEFAULT_LENGTH: 6,
    DEFAULT_ACCESS_EXPIRY: "15m",
    DEFAULT_REFRESH_EXPIRY: "7d"
  },
  
  SUPPORTED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  
  // 🔥 NEW: Extended Supported Types for Phase 1 Documents
  SUPPORTED_DOCUMENT_TYPES: [
    "application/pdf",                                                          // .pdf
    "application/msword",                                                       // .doc
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",    // .docx
    "application/vnd.ms-powerpoint",                                            // .ppt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",  // .pptx
    "application/zip",                                                          // .zip
    "text/plain"                                                                // .txt
  ],

  // 🔥 Added: Supported Audio Types for Voice Messages
  SUPPORTED_AUDIO_TYPES: [
    "audio/mpeg", // .mp3
    "audio/wav",  // .wav
    "audio/ogg",  // .ogg
    "audio/mp4"   // .m4a
  ],

  // 🔥 Added: Supported Video Types for Chat Media
  SUPPORTED_VIDEO_TYPES: [
    "video/mp4",
    "video/webm",
    "video/quicktime" // .mov
  ],
  
  // Security
  PASSWORD_MIN_LENGTH: 8,
  OTP_LENGTH: 6,
  OTP_EXPIRY_MINUTES: 10,

  // Caching (in Seconds)
  PROFILE_CACHE_TTL: 3600, // 1 hour
  MESSAGE_CACHE_TTL: 1800, // 🔥 NEW: 30 minutes for chat history
  CHAT_CACHE_TTL: 300,        // 5 minutes for the inbox list (changes frequently)
  CHAT_DETAIL_CACHE_TTL: 1800, // 30 minutes for chat settings/metadata
  
  // ========================
  // GROUP MODULE CONSTANTS
  // ========================
  GROUP: {
    MAX_MEMBERS: 256, // Standard WhatsApp/Telegram style limit
    MIN_NAME_LENGTH: 3,
    MAX_NAME_LENGTH: 100,
    MAX_ADMINS: 10,   // 🔥 NEW: Limit the number of admins per group
    MAX_DESCRIPTION_LENGTH: 500,
    INVITE_EXPIRY_HOURS: 72, // 🔥 NEW: Invites expire after 3 days (used by cleanup worker)
    MAX_BULK_ADD: 50,
    MAX_SEARCH_LENGTH: 50,
    INVITE_CODE_LENGTH: 16,
  },

  // ========================
  // CHAT MODULE CONSTANTS
  // ========================
  CHAT: {
    MAX_PINNED_CHATS: 5, // Prevents UI and DB sorting chaos
    TYPES: {             
      DIRECT: "direct",
      GROUP: "group"
    }
  },  

  VALIDATION: {
    NAME_MIN_LENGTH: 2,
    NAME_MAX_LENGTH: 50,
    USERNAME_MIN_LENGTH: 3,
    USERNAME_MAX_LENGTH: 30,
    BIO_MAX_LENGTH: 150,
    // 🔥 NEW: Message Module Limits
    MESSAGE_MAX_LENGTH: 5000,
    POLL_MIN_OPTIONS: 2,
    POLL_MAX_OPTIONS: 10,
    // 🔥 NEW: Allowed expiration times in HOURS (24 hours, 168 hours = 7 days, 2160 hours = 90 days)
    ALLOWED_EXPIRATIONS_HOURS: [24, 168, 2160],
    // 🔥 Added dynamic limits for Cloudinary URLs to remove magic numbers
    AVATAR_URL_MAX_LENGTH: 500,
    COVER_IMAGE_URL_MAX_LENGTH: 500,
    GROUP_ICON_URL_MAX_LENGTH: 500, // 🔥 NEW: Security for group avatars
    // 🔥 NEW: Added constraints for chat attachments
    ATTACHMENT_URL_MAX_LENGTH: 500,
    VOICE_URL_MAX_LENGTH: 500, // 🔥 NEW: Security for voice notes
    VIDEO_URL_MAX_LENGTH: 500  // 🔥 NEW: Security for videos
  },

  SOCKET_RATE_LIMITS: {
    MESSAGE_SEND_LIMIT: 50,
    GROUP_LIMIT: 20,           // 🔥 Renamed from GROUP_JOIN_LIMIT to cover all group actions
    REACTION_LIMIT: 100,
    CHAT_PIN_LIMIT: 20,
    GENERAL_LIMIT: 60,
    SEEN_LIMIT: 300,
    CONNECTION_LIMIT: 30,
    TYPING_LIMIT: 10,          // 🔥 NEW: Limit for typing spam
    TYPING_TTL_SECONDS: 10,    // 🔥 NEW: Shorter 10s window for typing
    TTL_SECONDS: 60,           // Standard 1-minute window
    SEEN_DEBOUNCE_SECONDS: 2,  // 🔥 NEW: Lock time for read receipts
    TYPING_THROTTLE_SECONDS: 5 // 🔥 NEW: Lock time for typing events
  },

  SOCKET_ROOMS: {
    GLOBAL_PRESENCE: "global_presence"
  }
});

module.exports = APP_CONSTANTS;