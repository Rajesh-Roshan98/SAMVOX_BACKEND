const cloudinaryStorage = require("./cloudinaryStorage");
const localStorage = require("./localStorage");
const logger = require("../../config/loggerConfig");

class StorageFactory {
  /**
   * Returns the appropriate storage provider based on environment variables.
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
