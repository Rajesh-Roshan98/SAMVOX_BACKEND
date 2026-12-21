const UploadService = require("../services/uploadService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// 🔥 NEW: Import your constants to remove magic numbers and strings
const {STATUS_CODES, API_MESSAGES} = require("../constants");

// ==========================================
// @route   POST /api/v1/uploads/avatar
// @desc    Upload/Update Profile Picture explicitly
// ==========================================
const uploadAvatar = asyncHandler(async (req, res) => {
  // 🔥 Normalize the file path before sending it to the Service
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  const updatedProfile = await UploadService.uploadAvatar(req.user._id, req.file || req.body.avatarUrl, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedProfile, API_MESSAGES.AVATAR_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/cover
// @desc    Upload cover image for profile/banner
// ==========================================
const uploadCoverImage = asyncHandler(async (req, res) => {
  // 🔥 UPDATED: Normalize the file path before sending it to the Service
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  // Pass req.file (if using multer) and req.body (if passing a URL string)
  const result = await UploadService.uploadCoverImage(req.user._id, req.file, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.COVER_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/chat-media
// @desc    Upload single media file inside a chat (Image, Video, Audio, etc.)
// ==========================================
const uploadChatMedia = asyncHandler(async (req, res) => {
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  // Returns: { url, type, fileName, size } to be attached to a message
  const result = await UploadService.uploadChatMedia(req.user._id, req.file, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.CHAT_MEDIA_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/voice
// @desc    Upload an audio voice note
// ==========================================
const uploadVoiceMessage = asyncHandler(async (req, res) => {
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  // Returns: { audioUrl, duration }
  const result = await UploadService.uploadVoiceMessage(req.user._id, req.file, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.VOICE_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/group-avatar
// @desc    Upload/Update a Group Chat Icon
// ==========================================
const uploadGroupIcon = asyncHandler(async (req, res) => {
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  const groupId = req.groupId || req.params?.groupId || req.query?.groupId || req.body?.groupId;
  const result = await UploadService.uploadGroupIcon(groupId, req.user._id, req.file, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.GROUP_ICON_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/attachment
// @desc    Upload documents (PDF, DOCX, ZIP, etc.)
// ==========================================
const uploadAttachment = asyncHandler(async (req, res) => {
  if (req.file) req.file.path = req.file.path || req.file.secure_url;

  // Returns: { fileName, size, mimeType, url }
  const result = await UploadService.uploadAttachment(req.user._id, req.file, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.ATTACHMENT_UPLOADED)
  );
});

// ==========================================
// @route   POST /api/v1/uploads/multiple
// @desc    Upload multiple files at once (e.g., 10 images)
// ==========================================
const uploadMultipleMedia = asyncHandler(async (req, res) => {
  // 🔥 UPDATED: Normalize the path for every file in the array
  if (req.files) req.files.forEach(file => file.path = file.path || file.secure_url);

  // Note: Uses req.files (plural) for multer multi-file arrays
  // Returns: [ { url }, { url }, { url } ]
  const result = await UploadService.uploadMultipleMedia(req.user._id, req.files, req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.MULTIPLE_FILES_UPLOADED)
  );
});

const uploadEncryptedMedia = asyncHandler(async (req, res) => {
  if (!req.file) {
    const ApiError = require("../utils/ApiError");
    const { ERROR_CODES } = require("../constants");
    throw new ApiError(STATUS_CODES.BAD_REQUEST, "Encrypted media file is required.", [], ERROR_CODES.FILE_001);
  }
  const url = req.file.path || req.file.secure_url;
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(
      STATUS_CODES.OK,
      {
        url,
        publicId: req.file.filename || req.file.public_id || null,
        resourceType: "raw",
        fileName: req.file.originalname || "encrypted.bin",
        mimeType: "application/octet-stream",
        size: req.file.size || 0,
      },
      "Encrypted media uploaded successfully."
    )
  );
});

module.exports = {
  uploadAvatar,
  uploadCoverImage,
  uploadChatMedia,
  uploadVoiceMessage,
  uploadGroupIcon,
  uploadAttachment,
  uploadMultipleMedia,
  uploadEncryptedMedia
};