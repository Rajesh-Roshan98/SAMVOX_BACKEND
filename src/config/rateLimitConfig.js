/**
 * Centralized configurations for API rate limiting.
 * Adjust these values based on your server capacity and traffic expectations.
 * Wrapped in Object.freeze() to prevent accidental runtime mutations.
 */
const rateLimitConfig = Object.freeze({
  global: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 300,                 // 300 requests per 15 mins
  }),

  health: Object.freeze({
    windowMs: 60 * 1000, // 1 minute
    max: 30,             // 30 health checks per minute
  }),
  
  auth: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,                  // 10 login attempts per 15 mins
  }),

  otp: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,                   // Max 5 OTP requests per hour per IP
  }),

  passwordReset: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,                   // Max 5 reset requests per 15 mins
  }),

  session: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 60,                  // Max 60 session inspection/revocation calls per 15 mins
  }),

  // 🔥 NEW: Message Rate Limit (Prevents chat spam and DB crashes)
  message: Object.freeze({
    windowMs: 60 * 1000, // 1 minute
    max: 120,             // Max 120 messages/edits/reactions per minute per user
  }),

  // 🔥 NEW: Chat Rate Limit (Prevents spamming chat creation, muting, pinning, etc.)
  chat: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50,                  // Max 50 chat list/setting actions per 15 mins
  }),

  // 🔥 NEW: Critical for Chat Apps (Prevents Cloudinary Spam & Bandwidth Drain)
  upload: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 50,                  // Max 50 file uploads per hour per IP
  }),

  // 🔥 NEW: Profile Rate Limit (Prevents spamming DB updates and Cloudinary avatar swaps)
  profile: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 30,                  // 30 profile updates per hour
  }),

  // 🔥 NEW: Group Rate Limit (Prevents malicious users from creating 1000s of fake groups)
  group: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 40,                  // 40 group actions (create/join/leave/edit) per 15 mins
  }),

  user: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,                 // 100 user actions (search, view, block, mute) per 15 mins
  }),

  // 🔥 NEW: Settings Rate Limit (Protects DB from settings-update spam)
  settings: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,                  // 20 settings updates per 15 mins
  }),

  dataExport: Object.freeze({
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    max: 3,                        // Max 3 data archive generation requests per day
  }),
  
  notification: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 120,                 // Max 120 general notification queries per 15 mins
  }),

  readNotification: Object.freeze({
    windowMs: 60 * 1000,      // 1 minute
    max: 100,                 // Max 100 mark-read operations per minute per user
  }),

  deleteNotification: Object.freeze({
    windowMs: 60 * 1000,      // 1 minute
    max: 50,                  // Max 50 soft-delete/clear operations per minute per user
  }),

  // Public Contact Us Rate Limit (Prevents spam bots & email queue flooding)
  contact: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,                   // Max 5 contact submissions per 15 mins per IP
  }),
  
});

module.exports = rateLimitConfig;