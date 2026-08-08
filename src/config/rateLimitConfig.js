/**
 * Centralized configurations for API rate limiting.
 * Adjust these values based on your server capacity and traffic expectations.
 * Wrapped in Object.freeze() to prevent accidental runtime mutations.
 */
const rateLimitConfig = Object.freeze({
  global: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 300,                 // 300 requests per 15 mins
    message: "Too many requests detected. Please try again later.",
  }),
  
  auth: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,                  // 10 login attempts per 15 mins
    message: "Too many login attempts. Account locked for 15 minutes.",
  }),

  // 🔥 NEW: Message Rate Limit (Prevents chat spam and DB crashes)
  message: Object.freeze({
    windowMs: 60 * 1000, // 1 minute
    max: 120,             // Max 120 messages/edits/reactions per minute per user
    message: "You are sending messages too quickly. Please slow down.",
  }),

  // 🔥 NEW: Chat Rate Limit (Prevents spamming chat creation, muting, pinning, etc.)
  chat: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50,                  // Max 50 chat list/setting actions per 15 mins
    message: "Too many chat actions. Please wait a moment and try again.",
  }),

  // 🔥 NEW: Critical for Chat Apps (Prevents Cloudinary Spam & Bandwidth Drain)
  upload: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 50,                  // Max 50 file uploads per hour per IP
    message: "Upload limit reached. Please wait before sharing more media.",
  }),

  // 🔥 NEW: Security against Email/OTP abuse
  otp: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,                   // Max 5 OTP requests per hour per IP
    message: "Too many OTP requests. Please wait an hour before requesting another.",
  }),

  // 🔥 NEW: Profile Rate Limit (Prevents spamming DB updates and Cloudinary avatar swaps)
  profile: Object.freeze({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 30,                  // 30 profile updates per hour
    message: "You have updated your profile too many times. Please try again later.",
  }),

  // 🔥 NEW: Group Rate Limit (Prevents malicious users from creating 1000s of fake groups)
  group: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 40,                  // 40 group actions (create/join/leave/edit) per 15 mins
    message: "Too many group actions. Please slow down.",
  }),

  user: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,                 // 100 user actions (search, view, block, mute) per 15 mins
    message: "Too many user-related requests. Please slow down.",
  }),

  // 🔥 NEW: Settings Rate Limit (Protects DB from settings-update spam)
  settings: Object.freeze({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,                  // 20 settings updates per 15 mins
    message: "Too many settings updates. Please wait a moment and try again.",
  }),

  // 🔥 NEW: Health Rate Limit (Prevents unauthenticated ping flooding)
  health: Object.freeze({
    windowMs: 60 * 1000, // 1 minute
    max: 30,             // 30 health checks per minute
    message: "Too many health check requests.",
  })
});

module.exports = rateLimitConfig;