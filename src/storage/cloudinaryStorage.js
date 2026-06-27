const cloudinary = require("../../config/cloudinaryConfig");
const logger = require("../../config/loggerConfig");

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
          });
        },
      );

      // Push the raw file buffer from Multer into the Cloudinary stream
      uploadStream.end(file.buffer);
    });
  }

  /**
   * Deletes a file from Cloudinary using its public ID.
   */
  async delete(publicId) {
    if (!publicId) return false;

    try {
      const result = await cloudinary.uploader.destroy(publicId);
      if (result.result !== "ok" && result.result !== "not found") {
        throw new Error(`Cloudinary responded with: ${result.result}`);
      }

      logger.info(`🗑️ Deleted from Cloudinary: ${publicId}`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to delete from Cloudinary: ${error.message}`);
      return false;
    }
  }
}

module.exports = new CloudinaryStorage();
