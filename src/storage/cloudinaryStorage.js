/**
 * ============================================================================
 * ⚠️ DEPRECATION & ARCHITECTURE NOTICE — NOT REQUIRED FOR SAMVOX CHAT APP
 * ============================================================================
 * This file is NOT required and is NOT used by the SAMVOX backend.
 * 
 * - File Uploads: Handled directly in the HTTP pipeline by Multer using
 *   'multer-storage-cloudinary' in `src/middleware/uploadMiddleware.js`.
 * - File Deletions: Handled asynchronously by `src/services/cloudinaryService.js`
 *   dispatched through `src/queues/mediaQueue.js`.
 * 
 * This custom streaming wrapper was originally written for direct buffer uploads,
 * but Multer's CloudinaryStorage engine replaced it. It can be safely deleted.
 * ============================================================================
 */

const cloudinary = require("../config/cloudinaryConfig");
const logger = require("../config/loggerConfig");

class CloudinaryStorage {
  /**
   * Streams a file buffer directly to Cloudinary.
   */
  async save(file, folder = "general") {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `chat_app/${folder}`,
          resource_type: "auto", // Automatically handles images, videos, or raw files like PDFs
        },
        (error, result) => {
          if (error) {
            logger.error(`❌ Cloudinary Upload Error: ${error.message}`);
            return reject(new Error("Failed to upload file to Cloudinary"));
          }

          logger.info(`☁️ File uploaded to Cloudinary: ${result.secure_url}`);

          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            // 🔥 NEW: Added these to seamlessly plug into your new UploadDTO!
            size: result.bytes,
            mimeType: result.format ? `${result.resource_type}/${result.format}` : result.resource_type,
            fileName: file.originalname || 'socket_stream_file'
          });
        },
      );

      // Push the raw file buffer from Multer into the Cloudinary stream
      uploadStream.end(file.buffer);
    });
  }

  /**
   * Deletes a file from Cloudinary using its public ID.
   * 🔥 FIX: Added resourceType default parameter to ensure PDFs and Voice Notes delete correctly!
   */
  async delete(publicId, resourceType = "image") {
    if (!publicId) return false;

    try {
      // Pass the resource_type so non-images (raw/video) don't fail silently
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      
      if (result.result !== "ok" && result.result !== "not found") {
        throw new Error(`Cloudinary responded with: ${result.result}`);
      }

      logger.info(`🗑️ Deleted from Cloudinary: ${publicId} [Type: ${resourceType}]`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to delete from Cloudinary: ${error.message}`);
      return false;
    }
  }
}

module.exports = new CloudinaryStorage();