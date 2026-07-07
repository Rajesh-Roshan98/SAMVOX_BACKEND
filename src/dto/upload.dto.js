/**
 * Normalizes raw file data (from Multer/Cloudinary) into a standard format.
 * This ensures the rest of your app doesn't care if you use Cloudinary or AWS S3!
 */
const UploadDTO = {
  toMediaAttachment: (file, bodyFallback = {}) => {
    // If a file was uploaded via Multer, extract its data. 
    // Otherwise, fallback to the manual data passed in the request body.
    return {
      url: file ? file.path : bodyFallback.url,
      fileName: file ? file.originalname : (bodyFallback.fileName || 'unknown_file'),
      mimeType: file ? file.mimetype : (bodyFallback.type || 'application/octet-stream'),
      size: file ? file.size : (bodyFallback.size || 0),
      // We keep publicId internally just in case we need to delete it later
      publicId: file ? file.filename : null 
    };
  }
};

module.exports = UploadDTO;