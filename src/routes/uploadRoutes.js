const express = require("express");
const router = express.Router();

// 1. Controllers & Services
const uploadController = require("../controllers/uploadController");

// 2. Gatekeepers (Multer Storage)
const uploadMiddleware = require("../middleware/uploadMiddleware");

// 3. Security (Joi Schemas, Auth & Rate Limiting)
const uploadValidation = require("../validations/uploadValidation");
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); 
const {APP_CONSTANTS, STATUS_CODES, ERROR_CODES} = require("../constants");

// 🔥 NEW: Import your error utilities for the Feature Guard
const ApiError = require("../utils/ApiError");

// Import the rate limit dispatcher
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware"); 

// Import your features configuration
const features = require("../config/features");

/**
 * ==========================================
 * SAMVOX MEDIA ENGINE: UPLOAD ROUTES
 * Base URL: /api/v1/uploads
 * ==========================================
 */

// Apply authentication to all upload routes
router.use(authMiddleware);

// Apply the 50-per-hour upload limit to ALL routes in this file
// This intercepts spam before it ever reaches Multer or Cloudinary!
router.use(rateLimitMiddleware("upload"));

// 🔥 THE FEATURE GUARD: Intercepts the request BEFORE Multer runs!
router.use((req, res, next) => {
  if (!features.enableMediaUploads) {
    // 🔥 FIXED: Standardized to use your custom ApiError and constants!
    return next(new ApiError(
      STATUS_CODES.SERVICE_UNAVAILABLE, 
      "Media uploads are currently disabled because Cloudinary is not configured.", 
      [], 
      ERROR_CODES.SYS_001
    ));
  }
  next(); // If true, allow the request to proceed to Multer
});

// ==========================================
// 1. User Avatar (Profile Picture)
// Frontend FormData key: 'avatar'
// ==========================================
router.post(
  "/avatar",
  uploadMiddleware.uploadAvatar.single("avatar"),
  validate(uploadValidation.avatarMetadataSchema),
  uploadController.uploadAvatar
);

// ==========================================
// 2. Profile Cover Image (Banner)
// Frontend FormData key: 'coverImage'
// ==========================================
router.post(
  "/cover",
  uploadMiddleware.uploadCover.single("coverImage"),
  validate(uploadValidation.coverSchema),
  uploadController.uploadCoverImage
);

// ==========================================
// 3. Single Chat Media (Image/Video)
// Frontend FormData key: 'media'
// ==========================================
router.post(
  "/chat-media",
  uploadMiddleware.uploadChatMedia.single("media"),
  validate(uploadValidation.chatMediaSchema),
  uploadController.uploadChatMedia
);

// ==========================================
// 4. Voice Notes (Audio)
// Frontend FormData key: 'voiceNote'
// ==========================================
router.post(
  "/voice",
  uploadMiddleware.uploadVoice.single("voiceNote"),
  validate(uploadValidation.voiceSchema),
  uploadController.uploadVoiceMessage
);

// ==========================================
// 5. Group Chat Icon
// Frontend FormData key: 'groupIcon' (Must also include 'groupId' in body)
// ==========================================
router.post(
  ["/group-avatar/:groupId", "/group-avatar"],
  uploadMiddleware.authorizeGroupIconUpload,
  uploadMiddleware.uploadGroupIcon.single("groupIcon"),
  validate(uploadValidation.groupIconSchema),
  uploadController.uploadGroupIcon
);

// ==========================================
// 6. Document Attachments (PDF, ZIP, DOCX)
// Frontend FormData key: 'document'
// ==========================================
router.post(
  "/attachment",
  uploadMiddleware.uploadAttachment.single("document"),
  validate(uploadValidation.attachmentSchema),
  uploadController.uploadAttachment
);

// ==========================================
// 7. Multiple File Upload (Bulk Chat Images)
// Frontend FormData key: 'mediaFiles'
// ==========================================
router.post(
  "/multiple",
  // Allow up to the max count defined in your constants (e.g., 10 files)
  uploadMiddleware.uploadMultipleMedia.array("mediaFiles", APP_CONSTANTS.MAX_MULTIPLE_FILES_COUNT),
  // Note: No specific Joi body schema needed here unless you pass extra text data with bulk uploads
  uploadController.uploadMultipleMedia
);

// ==========================================
// 8. E2EE Encrypted Binary Media (Phase 5)
// Frontend FormData key: 'media' (application/octet-stream, resource_type: raw)
// ==========================================
router.post(
  "/encrypted-media",
  uploadMiddleware.uploadEncryptedMedia.single("media"),
  uploadController.uploadEncryptedMedia
);

module.exports = router;