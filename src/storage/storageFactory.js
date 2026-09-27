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
 * This file remains solely as an educational reference demonstrating the
 * Storage Factory / Strategy pattern. It can be safely deleted at any time.
 * ============================================================================
 */

const cloudinaryStorage = require("./cloudinaryStorage");
const localStorage = require("./localStorage");
const logger = require("../config/loggerConfig");

class StorageFactory {
  /**
   * Returns the appropriate storage provider based on environment variables.
   * Implements the Factory/Strategy design pattern.
   */
  static getStorage() {
    // Defaults to 'cloudinary' for production safety if the variable is missing
    const provider = process.env.STORAGE_PROVIDER || "cloudinary";

    if (provider === "local") {
      logger.info("📦 Storage Factory: Initialized Local File Storage");
      return localStorage;
    }

    logger.info("☁️ Storage Factory: Initialized Cloudinary Storage");
    return cloudinaryStorage;
  }
}

// Instantiate and export the selected storage provider immediately
module.exports = StorageFactory.getStorage();