const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinaryConfig'); 
const { APP_CONSTANTS, STATUS_CODES, ERROR_CODES, API_MESSAGES } = require('../constants');
const GroupRepository = require('../repositories/groupRepository');

// 🔥 NEW: Import your error class
const ApiError = require("../utils/ApiError");

// ==========================================
// 1. Avatar Configuration (Existing)
// ==========================================
const avatarStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/avatars',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.IMAGE, 
    // Note: Cloudinary 'allowed_formats' expects extensions (jpg, png), not full mime-types
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      {
        width: APP_CONSTANTS.MEDIA_DIMENSIONS.AVATAR_MAX_DIMENSION,
        height: APP_CONSTANTS.MEDIA_DIMENSIONS.AVATAR_MAX_DIMENSION,
        crop: 'limit'
      },
      { quality: 'auto' }
    ],
    public_id: (req, file) => `user-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { 
    fileSize: APP_CONSTANTS.MAX_AVATAR_SIZE, // 5MB constant
    files: 1 
  },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_IMAGE_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      // 🔥 FIXED: Throws a 415 Unsupported Media Type with your custom FILE_002 code!
      cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid file type. Only JPG, PNG, WebP, and GIF are allowed.', [], ERROR_CODES.FILE_002), false);
    }
  }
});

// ==========================================
// 2. Chat Media Configuration
// ==========================================
const chatMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/attachments',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.AUTO, // Allows images, pdfs, etc.
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a', 'pdf', 'txt'],
    transformation: [{ quality: 'auto' }], // Vacuum-seals the media to save storage costs
    public_id: (req, file) => `media-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadChatMedia = multer({
  storage: chatMediaStorage,
  limits: { 
    fileSize: APP_CONSTANTS.MAX_CHAT_IMAGE_SIZE,  
    files: 1 
  },
  // The strict Bouncer blocking malicious files (.exe, .bat, etc.)
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      ...APP_CONSTANTS.SUPPORTED_IMAGE_TYPES,
      ...APP_CONSTANTS.SUPPORTED_VIDEO_TYPES,
      ...APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES,
      ...APP_CONSTANTS.SUPPORTED_AUDIO_TYPES
    ];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid media type. File format not supported.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 3. Cover Image Configuration (Existing)
// ==========================================
const coverStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/covers',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.IMAGE, 
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      {
        width: 1500,
        height: 375,
        crop: 'fill',
        gravity: 'auto'
      },
      { quality: 'auto' }
    ],
    public_id: (req, file) => `cover-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadCover = multer({
  storage: coverStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_COVER_SIZE, files: 1 }, 
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid file type for cover image.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 4. Voice Note Configuration (Existing)
// ==========================================
const voiceStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/voice_notes',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.VIDEO,
    allowed_formats: ['mp3', 'wav', 'ogg', 'm4a', 'mp4', 'webm'],
    public_id: (req, file) => `voice-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadVoice = multer({
  storage: voiceStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_VOICE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_AUDIO_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid audio type. Only MP3, WAV, OGG, and M4A are allowed.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 5. Group Icon Configuration & Pre-Authorization
// ==========================================
/**
 * Pre-upload authorization middleware for Group Icon uploads.
 * Ensures groupId is valid, the group exists, and the requesting user
 * is a group creator or admin BEFORE Multer streams any file to Cloudinary.
 */
const authorizeGroupIconUpload = async (req, res, next) => {
  try {
    const groupId = req.params?.groupId || req.query?.groupId || req.headers["x-group-id"] || req.body?.groupId;
    
    if (!groupId) {
      return next(new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Group ID is required as a route parameter (/group-avatar/:groupId) or query parameter (?groupId=) to authorize upload.",
        [],
        ERROR_CODES.FILE_003
      ));
    }

    if (!/^[0-9a-fA-F]{24}$/.test(groupId)) {
      return next(new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Invalid Group ID format",
        [],
        ERROR_CODES.GROUP_002
      ));
    }

    const group = await GroupRepository.findById(groupId);
    if (!group || group.isDeleted) {
      return next(new ApiError(
        STATUS_CODES.NOT_FOUND,
        API_MESSAGES.NOT_FOUND || "Group not found",
        [],
        ERROR_CODES.GROUP_001
      ));
    }

    const userId = req.user?._id?.toString() || req.user?.userId?.toString();
    const isCreator = group.creator && (group.creator._id ? group.creator._id.toString() : group.creator.toString()) === userId;
    const isAdmin = group.admins && group.admins.some(adminId => (adminId._id ? adminId._id.toString() : adminId.toString()) === userId);

    if (!isCreator && !isAdmin) {
      return next(new ApiError(
        STATUS_CODES.FORBIDDEN,
        API_MESSAGES.GROUP_ADMIN_ICON_ERROR || "Only group admins can update the group icon.",
        [],
        ERROR_CODES.GROUP_013
      ));
    }

    req.group = group;
    req.groupId = groupId;
    req.body = req.body || {};
    req.body.groupId = groupId; // Ensures downstream body validation succeeds
    next();
  } catch (error) {
    next(error);
  }
};

const groupIconStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/group_avatars',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.IMAGE,
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      {
        width: APP_CONSTANTS.MEDIA_DIMENSIONS.AVATAR_MAX_DIMENSION,
        height: APP_CONSTANTS.MEDIA_DIMENSIONS.AVATAR_MAX_DIMENSION,
        crop: 'limit'
      },
      { quality: 'auto' }
    ],
    public_id: (req, file) => `group-${req.group?._id || req.params?.groupId || req.query?.groupId || req.body?.groupId || 'new'}-${Date.now()}`
  }
});

const uploadGroupIcon = multer({
  storage: groupIconStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_AVATAR_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid file type for group icon.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 6. Document Attachment Configuration (Existing)
// ==========================================
const documentStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/documents',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.RAW,
    allowed_formats: ['pdf', 'txt'],
    public_id: (req, file) => `doc-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadAttachment = multer({
  storage: documentStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_DOCUMENT_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid document type.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 7. Multiple Media Configuration
// ==========================================
const multipleMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/attachments', 
    resource_type: 'auto', 
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a', 'pdf', 'txt'],
    transformation: [{ quality: 'auto' }], 
    public_id: (req, file) => `bulk-${req.user?._id || 'guest'}-${Date.now()}-${Math.round(Math.random() * 10000)}`
  }
});

const uploadMultipleMedia = multer({
  storage: multipleMediaStorage,
  limits: { 
    fileSize: APP_CONSTANTS.MAX_CHAT_IMAGE_SIZE, 
    files: APP_CONSTANTS.MAX_MULTIPLE_FILES_COUNT 
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      ...APP_CONSTANTS.SUPPORTED_IMAGE_TYPES,
      ...APP_CONSTANTS.SUPPORTED_VIDEO_TYPES,
      ...APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES,
      ...APP_CONSTANTS.SUPPORTED_AUDIO_TYPES
    ];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Invalid media type in bulk upload.', [], ERROR_CODES.FILE_002), false);
  }
});

// ==========================================
// 8. E2EE Encrypted Binary Media (Phase 5 — resource_type: 'raw')
// ==========================================
const encryptedMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'samvox/encrypted_attachments',
    resource_type: APP_CONSTANTS.RESOURCE_TYPES.RAW,
    public_id: (req, file) => `enc-${req.user?._id || 'guest'}-${Date.now()}-${Math.round(Math.random() * 10000)}.bin`
  }
});

const uploadEncryptedMedia = multer({
  storage: encryptedMediaStorage,
  limits: {
    fileSize: APP_CONSTANTS.MAX_DOCUMENT_SIZE, // 25MB max for encrypted binary payloads
    files: 1
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/octet-stream') cb(null, true);
    else cb(new ApiError(STATUS_CODES.UNSUPPORTED_MEDIA_TYPE, 'Encrypted uploads must be application/octet-stream.', [], ERROR_CODES.FILE_002), false);
  }
});

module.exports = {
  authorizeGroupIconUpload,
  uploadAvatar,
  uploadChatMedia,
  uploadCover,
  uploadVoice,
  uploadGroupIcon,
  uploadAttachment,
  uploadMultipleMedia,
  uploadEncryptedMedia
};