/**
 * Centralized configurations for API rate limiting.
 * Adjust these values based on your server capacity and traffic expectations.
 */
const rateLimitConfig = {
  global: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 300,                 // 300 requests per 15 mins
    message: "Too many requests detected. Please try again later.",
  },
  auth: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,                  // 10 login attempts per 15 mins
    message: "Too many login attempts. Account locked for 15 minutes.",
  }
};

module.exports = rateLimitConfig;