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
 * This local disk storage handler was originally written for saving files to
 * `public/uploads`, but Cloudinary is used exclusively. It can be safely deleted.
 * ============================================================================
 */

const fs = require("fs").promises;
const path = require("path");
const logger = require("../config/loggerConfig");
const { APP_CONSTANTS } = require("../constants");

class LocalStorage {
  constructor() {
    // Defines where local files will be saved (e.g., backend/public/uploads)
    this.basePath = path.join(__dirname, "../../public/uploads");

    // Ensure the base directory exists when the server starts
    fs.mkdir(this.basePath, { recursive: true }).catch((err) => {
      logger.error(
        `❌ Failed to create local storage directory: ${err.message}`,
      );
    });
  }

  /**
   * Saves a file buffer to the local disk.
   */
  async save(file, folder = "general") {
    try {
      const targetDir = path.join(this.basePath, folder);
      await fs.mkdir(targetDir, { recursive: true });

      // Create a unique filename to prevent overwriting
      const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${file.originalname.replace(/\s+/g, "_")}`;
      const filePath = path.join(targetDir, filename);

      // Write the file buffer to the disk
      await fs.writeFile(filePath, file.buffer);
      logger.info(`💾 File saved locally: ${folder}/${filename}`);

      return {
        url: `/uploads/${folder}/${filename}`, // The public URL the frontend will use
        publicId: `${folder}/${filename}`, // The internal ID used for deletion
        // 🔥 NEW: Added these to seamlessly plug into your new UploadDTO!
        size: file.size || file.buffer.length, // Fallback to buffer length if multer size is missing
        mimeType: file.mimetype || "application/octet-stream",
        fileName: file.originalname || filename
      };
    } catch (error) {
      logger.error(`❌ Local Storage Upload Error: ${error.message}`);
      throw new Error("Failed to save file locally");
    }
  }

  /**
   * Deletes a file from the local disk.
   * 🔥 FIX: Added resourceType to perfectly match the Cloudinary interface, even if unused locally!
   */
  async delete(publicId, resourceType = APP_CONSTANTS.RESOURCE_TYPES.IMAGE) {
    if (!publicId) return false;

    try {
      // 🔥 UPDATED: Removed the ".." so the server looks in the correct base folder!
      const filePath = path.join(this.basePath, publicId);
      await fs.unlink(filePath);
      logger.info(`🗑️ Deleted local file: ${publicId}`);
      return true;
    } catch (error) {
      // If the file doesn't exist, we don't want to crash the app, just log it
      if (error.code === "ENOENT") {
        logger.warn(`⚠️ Local file not found for deletion: ${publicId}`);
        return true;
      }
      logger.error(`❌ Failed to delete local file: ${error.message}`);
      return false;
    }
  }
}

module.exports = new LocalStorage();