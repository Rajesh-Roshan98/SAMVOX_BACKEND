const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinaryConfig'); 
const APP_CONSTANTS = require('../constants/appConstants'); // 🔥 IMPORT: Single Source of Truth

// ==========================================
// 1. Avatar Configuration (Existing)
// ==========================================
const avatarStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_avatars',
    resource_type: 'image', 
    // Note: Cloudinary 'allowed_formats' expects extensions (jpg, png), not full mime-types
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 500, height: 500, crop: 'limit' }, { quality: 'auto' }],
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
      cb(new Error('Invalid file type. Only JPG, PNG, WebP, and GIF are allowed.'), false);
    }
  }
});

// ==========================================
// 2. Chat Media Configuration
// ==========================================
const chatMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_attachments',
    resource_type: 'auto', // Allows images, pdfs, etc.
    transformation: [{ quality: 'auto' }], // 🔥 NEW: Vacuum-seals the media to save storage costs
    public_id: (req, file) => `media-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadChatMedia = multer({
  storage: chatMediaStorage,
  limits: { 
    fileSize: APP_CONSTANTS.MAX_CHAT_IMAGE_SIZE,  
    files: 1 
  },
  // 🔥 NEW: The strict Bouncer blocking malicious files (.exe, .bat, etc.)
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      ...APP_CONSTANTS.SUPPORTED_IMAGE_TYPES,
      ...APP_CONSTANTS.SUPPORTED_VIDEO_TYPES,
      ...APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES,
      ...APP_CONSTANTS.SUPPORTED_AUDIO_TYPES
    ];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid media type. File format not supported.'), false);
  }
});

// ==========================================
// 3. Cover Image Configuration (Existing)
// ==========================================
const coverStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_covers',
    resource_type: 'image', 
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    public_id: (req, file) => `cover-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadCover = multer({
  storage: coverStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_COVER_SIZE, files: 1 }, // 🔥 UPDATED: Now uses the new 8MB limit!
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type for cover image.'), false);
  }
});

// ==========================================
// 4. Voice Note Configuration (Existing)
// ==========================================
const voiceStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_voice_notes',
    resource_type: 'video', 
    public_id: (req, file) => `voice-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadVoice = multer({
  storage: voiceStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_VOICE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_AUDIO_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid audio type. Only MP3, WAV, OGG, and M4A are allowed.'), false);
  }
});

// ==========================================
// 5. Group Icon Configuration (Existing)
// ==========================================
const groupIconStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'group_avatars',
    resource_type: 'image', 
    transformation: [{ width: 500, height: 500, crop: 'limit' }, { quality: 'auto' }],
    public_id: (req, file) => `group-${req.body.groupId || 'new'}-${Date.now()}`
  }
});

const uploadGroupIcon = multer({
  storage: groupIconStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_AVATAR_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type for group icon.'), false);
  }
});

// ==========================================
// 6. Document Attachment Configuration (Existing)
// ==========================================
const documentStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_documents',
    resource_type: 'raw', 
    public_id: (req, file) => `doc-${req.user?._id || 'guest'}-${Date.now()}`
  }
});

const uploadAttachment = multer({
  storage: documentStorage,
  limits: { fileSize: APP_CONSTANTS.MAX_DOCUMENT_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid document type.'), false);
  }
});

// ==========================================
// 7. Multiple Media Configuration
// ==========================================
const multipleMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_attachments', 
    resource_type: 'auto', 
    transformation: [{ quality: 'auto' }], // 🔥 NEW: Vacuum-seals the media
    public_id: (req, file) => `bulk-${req.user?._id || 'guest'}-${Date.now()}-${Math.round(Math.random() * 10000)}`
  }
});

const uploadMultipleMedia = multer({
  storage: multipleMediaStorage,
  limits: { 
    fileSize: APP_CONSTANTS.MAX_CHAT_IMAGE_SIZE, 
    files: APP_CONSTANTS.MAX_MULTIPLE_FILES_COUNT 
  },
  // 🔥 NEW: Same strict Bouncer applied to bulk uploads
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      ...APP_CONSTANTS.SUPPORTED_IMAGE_TYPES,
      ...APP_CONSTANTS.SUPPORTED_VIDEO_TYPES,
      ...APP_CONSTANTS.SUPPORTED_DOCUMENT_TYPES,
      ...APP_CONSTANTS.SUPPORTED_AUDIO_TYPES
    ];
    if (allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid media type in bulk upload.'), false);
  }
});

module.exports = {
  uploadAvatar,
  uploadChatMedia,
  uploadCover,
  uploadVoice,
  uploadGroupIcon,
  uploadAttachment,
  uploadMultipleMedia 
};