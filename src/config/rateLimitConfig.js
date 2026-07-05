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
  })
});

module.exports = rateLimitConfig;