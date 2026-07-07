const express = require("express");
const router = express.Router();

// 1. Controllers & Services
const uploadController = require("../controllers/uploadController");

// 2. Gatekeepers (Multer Storage)
const uploadMiddleware = require("../middleware/uploadMiddleware");

// 3. Security (Joi Schemas & Auth)
const uploadValidation = require("../validations/uploadValidation");
const authMiddleware = require("../middleware/authMiddleware"); // Assuming you have a standard auth middleware
const validate = require("../middleware/validateMiddleware"); // Assuming you have a standard Joi validation wrapper
const APP_CONSTANTS = require("../constants/appConstants");

/**
 * ==========================================
 * SAMVOX MEDIA ENGINE: UPLOAD ROUTES
 * Base URL: /api/v1/upload
 * ==========================================
 */

// Apply authentication to all upload routes
router.use(authMiddleware);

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
  "/group-avatar",
  uploadMiddleware.uploadGroupIcon.single("groupIcon"),
  validate(uploadValidation.groupIconSchema), // 🔥 Ensures groupId is present!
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

module.exports = router;