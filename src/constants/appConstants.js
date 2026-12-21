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

  // ==========================================
  // TARGET MODELS (Dynamic references & Polymorphic queries)
  // ==========================================
  TARGET_MODELS: {
    CHAT: "Chat",
    GROUP: "Group",
    USER: "User",
    MESSAGE: "Message",
  },

  // ==========================================
  // RESOURCE TYPES (Cloudinary & Local Storage)
  // ==========================================
  RESOURCE_TYPES: {
    IMAGE: "image",
    VIDEO: "video",
    RAW: "raw",
    AUTO: "auto",
  },

  // ==========================================
  // AUTH MODULE CONSTANTS
  // ==========================================
  AUTH: {
    SALT_ROUNDS: 12,
    OTP_DEFAULT_LENGTH: 6,
    OTP_EXPIRY_MINUTES: 10,
    OTP_MAX_ATTEMPTS: 3,                  // Invalidate OTP after 3 failed attempts
    RESEND_OTP_COOLDOWN_SECONDS: 60,      // Rate limiting for OTP resend
    
    // Brute Force & Account Protection
    MAX_LOGIN_ATTEMPTS: 5,                // Lock account after 5 failed tries
    ACCOUNT_LOCK_DURATION_MINUTES: 15,    // Lock duration
    
    // Token Expiries
    DEFAULT_ACCESS_EXPIRY: "15m",
    DEFAULT_REFRESH_EXPIRY: "7d",
    REFRESH_TOKEN_TTL_DAYS: 7,
    
    // Passwords & Usernames
    PASSWORD_MIN_LENGTH: 8,
    PASSWORD_MAX_LENGTH: 16,

    // OTP Purpose Types
    OTP_PURPOSES: {
      EMAIL_VERIFICATION: "EMAIL_VERIFICATION",
      PASSWORD_RESET: "PASSWORD_RESET",
      TWO_FACTOR: "TWO_FACTOR",
      CHANGE_EMAIL: "CHANGE_EMAIL"
    }
  },

  // ==========================================
  // SESSION MODULE CONSTANTS (Device Tracking)
  // ==========================================
  SESSION: {
    MAX_ACTIVE_SESSIONS_PER_USER: 10,     // Prevents session collection bloat
    INACTIVE_SESSION_CLEANUP_DAYS: 30,    // Remove stale revoked sessions after 30 days
    HISTORY_PAGE_LIMIT: 10,               // Default login/session history pagination limit
    
    // Device Fallbacks
    DEFAULT_DEVICE_NAME: "Unknown Device",
    DEFAULT_BROWSER: "Unknown Browser",
    DEFAULT_OS: "Unknown OS",
    DEFAULT_IP: "0.0.0.0",
    DEFAULT_LOCATION: "Unknown Location",

    // Future Phase 2/3 Additions
    MAX_TRUSTED_DEVICES: 5,
    LOCATION_CHANGE_THRESHOLD_KM: 500     // Used for suspicious login alerts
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

  // Caching (in Seconds)
  TTL: {
    ONE_MINUTE: 60,
    FIVE_MINUTES: 300,
    FIFTEEN_MINUTES: 900,
    THIRTY_MINUTES: 1800,
    ONE_HOUR: 3600,
    ONE_DAY: 86400,
    ONE_WEEK: 604800,
  },

  // ========================
  // NOTIFICATION MODULE CONSTANTS
  // ========================
  NOTIFICATION: {
    DEFAULT_PRIORITY: "NORMAL",
    MAX_TITLE_LENGTH: 120,
    MAX_BODY_LENGTH: 500,
    DEFAULT_PAGE_LIMIT: 20,
    MAX_PAGE_LIMIT: 100,
    MAX_BATCH_IDS_LIMIT: 500,        // Max notification IDs in a single bulk operation
    UNREAD_PAGE_LIMIT: 50,           // Default unread notification query limit
    READ_RATE_LIMIT: 100,            // Max mark-read requests per user window
    DELETE_RATE_LIMIT: 50,           // Max delete requests per user window
    DUPLICATE_THROTTLE_SECONDS: 60,   // Aggregation window for rapid duplicate notifications
    RETENTION_DAYS: 30,               // Soft-deleted/read notification retention before cleanup
    EXPIRY_DAYS: 90,                  // Default TTL expiry for general alerts

    // 🔥 7-Day Inactivity & Re-Engagement Digest Email Rules (Rules 1, 8, 11)
    RE_ENGAGEMENT: {
      INACTIVITY_DAYS: 7,             // Minimum days since lastSeen (>= 7 days)
      COOLDOWN_DAYS: 7,               // Minimum wait between emails to prevent spam
      MAX_EMAILS_PER_MONTH: 4,        // Hard safety cap per 30-day window
      ROLLING_WINDOW_DAYS: 30,        // Window for resetting monthly counter
      MAX_SUMMARY_ITEMS: 5,           // Number of missed activity snippets in email
      CANDIDATE_BATCH_LIMIT: 100,     // Max candidates scanned per digest run
    }
  },

  // ========================
  // USER MODULE CONSTANTS
  // ========================
  USER: {
    PRESENCE_STATUS: {
      ONLINE: "online",
      OFFLINE: "offline",
      AWAY: "away",
      BUSY: "busy",
    },
    DEFAULT_PRESENCE: "offline",
    MAX_RECENT_CONTACTS: 20,       // Caps array size in User document
    MAX_BLOCKED_USERS: 1000,       // Safety limit against array bloat
    MAX_MUTED_USERS: 1000,         // Safety limit against array bloat
    MAX_MUTUAL_GROUPS_LIMIT: 50,   // Max mutual groups returned in one query
    MAX_SUGGESTIONS_LIMIT: 20,     // Max suggested users returned
    DEFAULT_RECENT_CONTACTS_LIMIT: 10, // Default recent contacts limit
    DEFAULT_SUGGESTIONS_LIMIT: 5,      // Default suggestions limit
    IDLE_TIMEOUT_MINUTES: 15, // Auto-switch to "away" after 15 mins of inactivity
    DIRECTORY_PAGE_LIMIT: 20,
    DIRECTORY_MAX_LIMIT: 50,
    ACCOUNT_DELETE_GRACE_DAYS: 30,
  },

  // ========================
  // 🔥 SETTINGS MODULE CONSTANTS
  // ========================
  SETTINGS: {
    PRIVACY_OPTIONS: ["everyone", "contacts", "nobody"],
    WALLPAPER_OPTIONS: ["default", "dark", "gradient", "nature", "custom"],
    THEMES: ["light", "dark", "system"],
    FONT_SIZES: ["small", "medium", "large"],
    TIME_FORMATS: ["12hr", "24hr"],
    DISAPPEARING_TIMERS: ["off", "24h", "7d", "90d"],
    SESSION_TIMEOUTS: ["immediately", "1min", "15min", "never"],
    MEDIA_QUALITIES: ["standard", "hd"],
    SUPPORTED_LANGUAGES: ["en", "hi", "fr", "de"],
    EXPORT_FORMATS: ["json", "html"],
    DEFAULT_EXPORT_FORMAT: "json",
    DATA_EXPORT_COOLDOWN_HOURS: 24, // Limits data export requests to once per day
    MAX_EXPORT_FILE_AGE_DAYS: 7,
    EXPORT_RETENTION_DAYS: 7,
  },

  // ========================
  // DEFAULT USER PREFERENCES
  // ========================
  DEFAULTS: {
    SETTINGS: {
      privacy: {
        showOnlineStatus: "everyone",
        showLastSeen: "everyone",
        readReceipts: true,
        profilePhotoVisibility: "everyone",
        bioVisibility: "everyone",
        groupInvites: "everyone",
        friendRequests: "everyone",
        messageRequests: "everyone",
        disappearingMessagesDefault: "off",
        discoverableInSearch: true,
      },
      notifications: {
        pushNotifications: true,
        messageNotifications: true,
        groupNotifications: true,
        mentionNotifications: true,
        emailNotifications: true,
        securityAlerts: true,          // 🔒 Critical Security Alert (Non-toggleable)
        reEngagementEmails: true,      // 🔥 7-day inactivity digest toggle (Rule 6)
        sound: true,
        vibration: true,
        showPreview: true,
      },
      chat: {
        autoDownloadImages: true,
        autoDownloadVideos: false,
        autoDownloadDocuments: false,
        autoDownloadAudio: true,
        enterToSend: false,
        typingIndicators: true,
        linkPreview: true,
        wallpaper: "default",
        fontSize: "medium",
      },
      security: {
        twoFactorEnabled: false,
        loginAlerts: true,
        deviceNotifications: true,
        sessionTimeout: "never",
      },
      appearance: {
        theme: "system",
        language: "en",
        timeFormat: "12hr",
      },
      dataAndStorage: {
        mediaUploadQuality: "standard",
        lowDataUsageCalls: false,
      },
    },
  },

  // ========================
  // GROUP MODULE CONSTANTS
  // ========================
  GROUP: {
    MAX_MEMBERS: 256, // Standard WhatsApp/Telegram style limit
    MIN_NAME_LENGTH: 3,
    MAX_NAME_LENGTH: 100,
    MAX_ADMINS: 10,   // 🔥 NEW: Limit the number of admins per group
    MAX_DESCRIPTION_LENGTH: 500,
    INVITE_EXPIRY_HOURS: 168, // Default 7-day enterprise invite expiration
    MAX_BULK_ADD: 50,
    MAX_SEARCH_LENGTH: 50,
    INVITE_CODE_LENGTH: 16,
  },

  // ========================
  // CHAT MODULE CONSTANTS
  // ========================
  CHAT: {
    MAX_PINNED_CHATS: 5, // Prevents UI and DB sorting chaos
    MESSAGES_PAGE_LIMIT: 50, // Default paginated message fetch limit
    TYPES: {             
      DIRECT: "direct",
      GROUP: "group"
    }
  },

  // ========================
  // NOTIFICATION MODULE CONSTANTS
  // ========================
  NOTIFICATION: {
    CHANNELS: {
      IN_APP: "in_app",
      PUSH: "push",
      EMAIL: "email",
      SMS: "sms",
    },
  },

  // ==========================================
  // QUEUE MODULE CONSTANTS & RETRY LIMITS
  // ==========================================
  QUEUE: {
    ATTEMPTS: 3,                   // Default retry count for BullMQ jobs
    BACKOFF_DELAY_MS: 2000,        // Default retry backoff delay (2 seconds)
    EMAIL_BACKOFF_DELAY_MS: 5000,  // Email queue backoff delay (5 seconds)
    FAILED_JOBS_RETENTION: 50,     // Max failed jobs kept in Redis for audit
  },

  // ==========================================
  // CLEANUP & CRON BATCH LIMITS
  // ==========================================
  CLEANUP: {
    BATCH_SIZE: 500,        // Default records processed per database query batch (e.g., zombie accounts, disappearing msgs, soft-deleted msgs)
    MAX_ITERATIONS: 20,     // Max loop cycles per cron run (safety cap: 20 * 500 = 10,000 records max)
    MEDIA_CHUNK_SIZE: 100,  // Max media files batched into a single BullMQ bulk deletion job
    RETENTION_DAYS: 30,     // Soft-deleted messages, groups, chats, notifications retention
    ZOMBIE_CUTOFF_HOURS: 24, // Unverified zombie accounts age cutoff
    TEMP_FILE_MAX_AGE_HOURS: 24, // Maximum lifetime for orphaned temp upload files
  },

  VALIDATION: {
    DEVICE_ID_MAX_LENGTH: 255,
    DEVICE_NAME_MAX_LENGTH: 100,
    IP_ADDRESS_MAX_LENGTH: 45,
    USER_AGENT_MAX_LENGTH: 500,
    NAME_MIN_LENGTH: 2,
    NAME_MAX_LENGTH: 50,
    USERNAME_MIN_LENGTH: 3,
    USERNAME_MAX_LENGTH: 30,
    BIO_MAX_LENGTH: 150,
    // User Module Validations
    USER_SEARCH_MIN_LENGTH: 2,
    USER_SEARCH_MAX_LENGTH: 50,
    STATUS_MESSAGE_MAX_LENGTH: 100,

    // Notification Module Validations
    NOTIFICATION_TITLE_MAX_LENGTH: 120,
    NOTIFICATION_BODY_MAX_LENGTH: 500,
    NOTIFICATION_BATCH_MAX_COUNT: 500,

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
    VIDEO_URL_MAX_LENGTH: 500,  // 🔥 NEW: Security for videos
    // 🔥 SETTINGS MODULE VALIDATIONS
    WALLPAPER_MAX_LENGTH: 500, // Enforces URL/String constraints for custom wallpaper paths
    LANGUAGE_CODE_MAX_LENGTH: 10, // Supports language tags like "en", "en-US", "hi"
    LOCATION_MAX_LENGTH: 100,
    ACCOUNT_DELETE_REASON_MAX_LENGTH: 500, // Max characters for delete account feedback
    REPORT_REASON_MAX_LENGTH: 100,         // Max characters for report user reason
    REPORT_DETAILS_MAX_LENGTH: 500,        // Max characters for report user details
  },

  SOCKET_RATE_LIMITS: {
    MESSAGE_SEND_LIMIT: 50,
    GROUP_LIMIT: 20,           // 🔥 Renamed from GROUP_JOIN_LIMIT to cover all group actions
    USER_ACTION_LIMIT: 100,      // Max 100 user block/mute/presence requests per window
    REACTION_LIMIT: 100,
    CHAT_PIN_LIMIT: 20,
    GENERAL_LIMIT: 60,
    SEEN_LIMIT: 300,
    CONNECTION_LIMIT: 30,
    TYPING_LIMIT: 10,          // 🔥 NEW: Limit for typing spam
    TYPING_TTL_SECONDS: 10,    // 🔥 NEW: Shorter 10s window for typing
    TTL_SECONDS: 60,           // Standard 1-minute window
    SEEN_DEBOUNCE_SECONDS: 2,  // 🔥 NEW: Lock time for read receipts
    TYPING_THROTTLE_SECONDS: 5, // 🔥 NEW: Lock time for typing events
    // 🔥 SETTINGS SOCKET RATE LIMITS
    SETTINGS_UPDATE_LIMIT: 30, // Max 30 settings update toggles per 1-minute window
    NOTIFICATION_ACTION_LIMIT: 60,
  },

  SOCKET_ROOMS: {
    GLOBAL_PRESENCE: "global_presence"
  },

  // ========================
  // MEDIA TRANSFORMATION DIMENSIONS
  // ========================
  MEDIA_DIMENSIONS: {
    AVATAR_MAX_DIMENSION: 500, // Cloudinary resize transformation limit for avatars and group icons
  },

  // ========================
  // CONTACT US MODULE CONSTANTS
  // ========================
  CONTACT: {
    NAME_MIN_LENGTH: 2,
    NAME_MAX_LENGTH: 100,
    EMAIL_MAX_LENGTH: 160,
    SUBJECT_MIN_LENGTH: 3,
    SUBJECT_MAX_LENGTH: 150,
    MESSAGE_MIN_LENGTH: 10,
    MESSAGE_MAX_LENGTH: 2000,
    EMAIL_COOLDOWN_SECONDS: 120,      // 2 minutes per email
    DUPLICATE_WINDOW_SECONDS: 900,    // 15 minutes per identical payload hash
  },

  // ========================
  // SECURITY & TOKENS
  // ========================
  SECURITY: {
    CSRF_TTL_MS: 2 * 60 * 60 * 1000, // 2 hours CSRF token validity
  }
});

module.exports = APP_CONSTANTS;