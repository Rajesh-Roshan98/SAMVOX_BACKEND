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
  MAX_MEDIA_SIZE: 50 * 1024 * 1024, // 50MB
  SUPPORTED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  SUPPORTED_FILE_TYPES: ["application/pdf", "application/msword", "text/plain"],
  
  // Security
  PASSWORD_MIN_LENGTH: 8,
  OTP_LENGTH: 6,
  OTP_EXPIRY_MINUTES: 10,

  // Caching (in Seconds)
  PROFILE_CACHE_TTL: 3600, // 1 hour

  VALIDATION: {
    NAME_MIN_LENGTH: 2,
    NAME_MAX_LENGTH: 50,
    USERNAME_MIN_LENGTH: 3,
    USERNAME_MAX_LENGTH: 30,
    BIO_MAX_LENGTH: 150,
    // 🔥 Added dynamic limits for Cloudinary URLs to remove magic numbers
    AVATAR_URL_MAX_LENGTH: 500,
    COVER_IMAGE_URL_MAX_LENGTH: 500
  }
});

module.exports = APP_CONSTANTS;