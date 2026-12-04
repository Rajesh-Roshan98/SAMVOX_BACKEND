const cloudinary = require("../config/cloudinaryConfig");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const ApiError = require("../utils/ApiError");
const STATUS_CODES = require("../constants/statusCodes");

const SUPPORTED_RESOURCE_TYPES = Object.freeze(["image", "video", "raw"]);

const CloudinaryService = {
  SUPPORTED_RESOURCE_TYPES,

  /**
   * Deletes a single media file from Cloudinary using exact publicId and resourceType.
   *
   * @param {Object} params
   * @param {string} params.publicId - Exact Cloudinary public ID
   * @param {"image"|"video"|"raw"} [params.resourceType="image"] - Cloudinary resource type
   * @returns {Promise<{success: boolean, result: string, publicId: string, resourceType: string}>}
   */
  deleteMedia: async ({ publicId, resourceType = "image" }) => {
    if (!publicId || typeof publicId !== "string" || publicId.trim() === "") {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Valid publicId string is required for media deletion"
      );
    }

    if (!SUPPORTED_RESOURCE_TYPES.includes(resourceType)) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        `Invalid resourceType: "${resourceType}". Supported types: ${SUPPORTED_RESOURCE_TYPES.join(", ")}`
      );
    }

    const trimmedPublicId = publicId.trim();

    try {
      const response = await cloudinary.uploader.destroy(trimmedPublicId, {
        resource_type: resourceType,
        invalidate: true,
      });

      const result = response?.result;

      // "ok" = deleted successfully
      // "not found" = asset does not exist, treated as successful/idempotent
      if (result === "ok" || result === "not found") {
        logger.info(
          `🗑️ Cloudinary media deleted [${resourceType}]: ${trimmedPublicId} (result: ${result})`
        );
        return {
          success: true,
          result,
          publicId: trimmedPublicId,
          resourceType,
        };
      }

      // Unexpected result from Cloudinary (e.g. error status)
      logger.error(
        `❌ Unexpected Cloudinary deletion result for [${resourceType}] ${trimmedPublicId}: ${result}`
      );
      throw new Error(
        `Cloudinary deletion returned unexpected result: ${result || JSON.stringify(response)}`
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error(
        `❌ Failed to delete media from Cloudinary [${resourceType}] ${trimmedPublicId}: ${error.message}`
      );
      throw error;
    }
  },

  /**
   * Deletes multiple media assets in bulk, grouped by their resource types.
   *
   * @param {Array<{publicId: string, resourceType: "image"|"video"|"raw"}>} files
   * @returns {Promise<{success: boolean, totalRequested: number, deletedCount: number, details: Object}>}
   */
  deleteBulkMedia: async (files) => {
    if (!files || (Array.isArray(files) && files.length === 0)) {
      return {
        success: true,
        totalRequested: 0,
        deletedCount: 0,
        details: {},
      };
    }

    if (!Array.isArray(files)) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Files parameter must be an array for bulk media deletion"
      );
    }

    // Validate entries and group by resourceType
    const grouped = {
      image: [],
      video: [],
      raw: [],
    };

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      if (!item || typeof item !== "object") {
        throw new ApiError(
          STATUS_CODES.BAD_REQUEST,
          `Invalid media entry at index ${i}: item must be an object`
        );
      }

      const { publicId, resourceType = "image" } = item;

      if (!publicId || typeof publicId !== "string" || publicId.trim() === "") {
        throw new ApiError(
          STATUS_CODES.BAD_REQUEST,
          `Invalid media entry at index ${i}: valid publicId is required`
        );
      }

      if (!SUPPORTED_RESOURCE_TYPES.includes(resourceType)) {
        throw new ApiError(
          STATUS_CODES.BAD_REQUEST,
          `Invalid resourceType "${resourceType}" at index ${i}. Supported types: ${SUPPORTED_RESOURCE_TYPES.join(", ")}`
        );
      }

      grouped[resourceType].push(publicId.trim());
    }

    const allDeleted = {};
    let totalDeleted = 0;

    try {
      for (const type of SUPPORTED_RESOURCE_TYPES) {
        const publicIds = grouped[type];
        if (publicIds.length === 0) continue;

        logger.info(
          `🗑️ Initiating bulk deletion of ${publicIds.length} assets of type [${type}]`
        );

        const response = await cloudinary.api.delete_resources(publicIds, {
          resource_type: type,
          invalidate: true,
        });

        const deletedMap = response?.deleted || {};

        for (const [id, status] of Object.entries(deletedMap)) {
          allDeleted[id] = status;
          if (status === "deleted" || status === "not_found") {
            totalDeleted++;
          } else {
            logger.error(
              `❌ Bulk deletion unexpected status for ${id} [${type}]: ${status}`
            );
            throw new Error(
              `Bulk deletion failed for asset ${id} with status: ${status}`
            );
          }
        }
      }

      logger.info(
        `✅ Bulk media deletion completed: ${totalDeleted}/${files.length} assets handled`
      );

      return {
        success: true,
        totalRequested: files.length,
        deletedCount: totalDeleted,
        details: allDeleted,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      logger.error(`❌ Failed bulk media deletion: ${error.message}`);
      throw error;
    }
  },

  /**
   * Backward-compatibility wrapper for legacy callers that pass a file URL or path.
   * Extracts folder/publicId and delegates to deleteMedia().
   *
   * @deprecated Use deleteMedia({ publicId, resourceType }) directly.
   * @param {string} fileUrl
   * @param {string} [legacyResourceType]
   * @returns {Promise<boolean>}
   */
  deleteFile: async (fileUrl, legacyResourceType) => {
    if (!fileUrl) return false;

    try {
      let fullPublicId = fileUrl;
      let folder = "";

      if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
        const uploadIndex = fileUrl.indexOf("/upload/");
        if (uploadIndex !== -1) {
          let pathAfterUpload = fileUrl.substring(uploadIndex + 8);
          // Strip optional transformations and version: e.g. "w_200,h_200/v1612345/" or "v1/"
          pathAfterUpload = pathAfterUpload.replace(/^(?:[^\/]+\/)*?(?:v\d+\/)/, "");
          const lastDot = pathAfterUpload.lastIndexOf(".");
          fullPublicId = lastDot !== -1 ? pathAfterUpload.substring(0, lastDot) : pathAfterUpload;
          folder = fullPublicId.includes("/") ? fullPublicId.substring(0, fullPublicId.lastIndexOf("/")) : "";
        } else {
          const urlParts = fileUrl.split("/");
          const filenameWithExtension = urlParts[urlParts.length - 1];

          const publicId = filenameWithExtension.includes(".")
            ? filenameWithExtension.substring(0, filenameWithExtension.lastIndexOf("."))
            : filenameWithExtension;

          folder = urlParts[urlParts.length - 2] || "";
          fullPublicId = folder ? `${folder}/${publicId}` : publicId;
        }
      } else {
        const parts = fileUrl.split("/");
        if (parts.length > 1) {
          folder = parts[0];
        }
      }

      let resourceType = legacyResourceType || "image";
      if (!legacyResourceType) {
        if (folder === "chat_documents" || fullPublicId.includes("documents")) {
          resourceType = "raw";
        } else if (folder === "chat_voice_notes" || fullPublicId.includes("voice_notes")) {
          resourceType = "video";
        }
      }

      await CloudinaryService.deleteMedia({
        publicId: fullPublicId,
        resourceType,
      });

      return true;
    } catch (error) {
      logger.error(`❌ Failed to delete file via legacy deleteFile: ${error.message}`);
      return false;
    }
  },

  /**
   * Checks whether Cloudinary credentials are configured via envConfig.
   * @returns {boolean}
   */
  isConfigured: () => {
    const { cloudName, apiKey, apiSecret } = envConfig.cloudinary || {};
    return Boolean(cloudName && apiKey && apiSecret);
  },

  /**
   * Uploads a UTF-8 string or Buffer as a raw file (e.g., GDPR JSON/HTML archive) to Cloudinary.
   *
   * @param {Object} params
   * @param {string|Buffer} params.content - File payload
   * @param {string} params.publicId - Target public ID (including extension for raw files)
   * @param {string} [params.folder="samvox/exports"] - Destination Cloudinary folder
   * @returns {Promise<{secureUrl: string, publicId: string}>}
   */
  uploadRawBuffer: ({ content, publicId, folder = "samvox/exports" }) => {
    if (!CloudinaryService.isConfigured()) {
      throw new ApiError(
        STATUS_CODES.SERVICE_UNAVAILABLE,
        "Cloudinary credentials are not configured."
      );
    }

    return new Promise((resolve, reject) => {
      const buffer = Buffer.isBuffer(content) ? content : Buffer.from(String(content), "utf8");
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: "raw",
          overwrite: true,
        },
        (error, result) => {
          if (error) {
            logger.error(`❌ Failed to upload raw asset [${folder}/${publicId}]: ${error.message}`);
            return reject(error);
          }
          logger.info(`☁️ Uploaded raw asset to Cloudinary: ${result?.public_id}`);
          return resolve({
            secureUrl: result?.secure_url || null,
            publicId: result?.public_id || `${folder}/${publicId}`,
          });
        }
      );
      stream.end(buffer);
    });
  },

  /**
   * Lists raw assets under a given folder prefix older than `cutoffDate` and bulk-deletes them.
   *
   * @param {Object} params
   * @param {string} [params.prefix="samvox/exports/"] - Cloudinary folder prefix
   * @param {Date} params.cutoffDate - Assets created before this timestamp will be deleted
   * @param {number} [params.maxResults=100] - Max assets inspected per sweep
   * @returns {Promise<{deletedCount: number}>}
   */
  purgeExpiredRawByPrefix: async ({ prefix = "samvox/exports/", cutoffDate, maxResults = 100 }) => {
    if (!CloudinaryService.isConfigured()) {
      return { deletedCount: 0 };
    }

    const listing = await cloudinary.api.resources({
      type: "upload",
      resource_type: "raw",
      prefix,
      max_results: maxResults,
    });

    const expiredPublicIds = (listing?.resources || [])
      .filter((item) => item?.created_at && new Date(item.created_at) < cutoffDate)
      .map((item) => item.public_id);

    if (expiredPublicIds.length === 0) {
      return { deletedCount: 0 };
    }

    const files = expiredPublicIds.map((publicId) => ({
      publicId,
      resourceType: "raw",
    }));

    const result = await CloudinaryService.deleteBulkMedia(files);
    return { deletedCount: result.deletedCount };
  },
};

module.exports = CloudinaryService;