const cloudinary = require("../config/cloudinaryConfig");
const logger = require("../config/loggerConfig");

const CloudinaryService = {
  /**
   * Deletes an image from Cloudinary using its public ID or full URL.
   */
  deleteFile: async (fileUrl) => {
    if (!fileUrl) return false;

    try {
      // Extract the public ID from a standard Cloudinary URL
      const urlParts = fileUrl.split("/");
      const filenameWithExtension = urlParts[urlParts.length - 1];
      const publicId = filenameWithExtension.split(".")[0];

      // Assuming your folder is 'chat_avatars' as defined in uploadMiddleware
      const fullPublicId = `chat_avatars/${publicId}`;

      await cloudinary.uploader.destroy(fullPublicId);
      logger.info(`🗑️ Deleted file from Cloudinary: ${fullPublicId}`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to delete from Cloudinary: ${error.message}`);
      return false;
    }
  }
};

module.exports = CloudinaryService;