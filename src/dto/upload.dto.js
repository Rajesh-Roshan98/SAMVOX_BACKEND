/**
 * Normalizes raw file data (from Multer/Cloudinary) into a standard format.
 * This ensures the rest of your app doesn't care if you use Cloudinary or AWS S3!
 */
const determineResourceType = (mimetype, explicitType) => {
  if (explicitType && ["image", "video", "raw"].includes(explicitType)) {
    return explicitType;
  }
  if (!mimetype) return "image";
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/") || mimetype.startsWith("audio/")) return "video";
  return "raw";
};

const UploadDTO = {
  toMediaAttachment: (file, bodyFallback = {}) => {
    // If a file was uploaded via Multer, extract its data. 
    // Otherwise, fallback to the manual data passed in the request body.
    const mimeType = file ? file.mimetype : (bodyFallback.type || bodyFallback.mimeType || 'application/octet-stream');
    const resourceType = determineResourceType(
      mimeType,
      file?.resource_type || bodyFallback.resourceType
    );

    return {
      url: file ? (file.path || file.secure_url) : bodyFallback.url,
      fileName: file ? file.originalname : (bodyFallback.fileName || 'unknown_file'),
      mimeType,
      size: file ? file.size : (bodyFallback.size || 0),
      publicId: file ? (file.filename || file.public_id) : (bodyFallback.publicId || null),
      resourceType,
      duration: bodyFallback.duration || 0
    };
  }
};

module.exports = UploadDTO;