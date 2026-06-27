const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinaryConfig'); // Using the config we already built

// 1. Avatar Configuration
const avatarStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_avatars',
    resource_type: 'image', 
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 500, height: 500, crop: 'limit' }, { quality: 'auto' }],
    public_id: (req, file) => `user-${req.user?.userId || 'guest'}-${Date.now()}`
  }
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, and WebP are allowed for avatars.'), false);
  }
});

// 2. Chat Media Configuration (For sending images in messages)
const chatMediaStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'chat_attachments',
    resource_type: 'auto', // Allows images, pdfs, etc.
    public_id: (req, file) => `media-${req.user?.userId}-${Date.now()}`
  }
});

const uploadChatMedia = multer({
  storage: chatMediaStorage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 }, // 10MB limit, up to 5 files at once
});

module.exports = {
  uploadAvatar,
  uploadChatMedia
};