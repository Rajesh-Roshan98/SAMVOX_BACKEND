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
    max: 60,             // Max 60 messages/edits/reactions per minute per user
    message: "You are sending messages too quickly. Please slow down.",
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
  })
});

module.exports = rateLimitConfig;