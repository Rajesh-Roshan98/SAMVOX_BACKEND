const cloudinary = require("../config/cloudinaryConfig");
const logger = require("../config/loggerConfig");

const CloudinaryService = {
  /**
   * Deletes a file from Cloudinary using its full URL or direct publicId/path.
   * Automatically detects the folder and correctly infers the resource_type.
   */
  deleteFile: async (fileUrl) => {
    if (!fileUrl) return false;

    try {
      let fullPublicId = fileUrl;
      let folder = "";

      // Check if input is a full HTTP URL or a direct publicId/path string
      if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
        // Extract the filename from a standard Cloudinary URL
        const urlParts = fileUrl.split("/");
        const filenameWithExtension = urlParts[urlParts.length - 1];
        
        // 🔥 UPDATED: Safe extraction of the publicId, even if the filename contains multiple dots!
        const publicId = filenameWithExtension.includes(".") 
          ? filenameWithExtension.substring(0, filenameWithExtension.lastIndexOf("."))
          : filenameWithExtension;

        // Dynamically grab the folder from the URL right before the filename
        folder = urlParts[urlParts.length - 2] || ""; 

        // Combine them to get the exact path Cloudinary needs
        fullPublicId = folder ? `${folder}/${publicId}` : publicId;
      } else {
        // Handles direct publicId or folder/publicId strings
        const parts = fileUrl.split("/");
        if (parts.length > 1) {
          folder = parts[0];
        }
      }

      // 🔥 FIX: Cloudinary fails to delete raw/video files if we don't specify the resource_type!
      // We can map the resource type based on the folders we created in uploadMiddleware.js
      let resourceType = 'image'; // Default for avatars, covers, group icons, and chat images
      
      if (folder === 'chat_documents') {
        resourceType = 'raw';
      } else if (folder === 'chat_voice_notes') {
        resourceType = 'video'; // Cloudinary categorizes audio under 'video' APIs
      }

      // Pass the resource_type to ensure PDFs, ZIPs, and Voice notes actually get deleted!
      await cloudinary.uploader.destroy(fullPublicId, { resource_type: resourceType });
      logger.info(`🗑️ Deleted file from Cloudinary: ${fullPublicId} [Type: ${resourceType}]`);
      
      return true;
    } catch (error) {
      logger.error(`❌ Failed to delete from Cloudinary: ${error.message}`);
      return false;
    }
  }
};

module.exports = CloudinaryService;