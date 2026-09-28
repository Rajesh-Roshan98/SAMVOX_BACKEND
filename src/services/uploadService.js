const UserRepository = require("../repositories/userRepository");
const GroupRepository = require("../repositories/groupRepository"); 
const ApiError = require("../utils/ApiError");

const { STATUS_CODES, ERROR_CODES, JOBS, API_MESSAGES } = require("../constants");

const CacheService = require("./cacheService");

// Standardization Pipeline (The Bridge)
const UploadDTO = require("../dto/upload.dto");
const UploadMapper = require("../mappers/uploadMapper");

const { mediaQueue } = require("../queues/mediaQueue");
const logger = require("../config/loggerConfig");

/**
 * Helper to extract Cloudinary folder/publicId from a Cloudinary URL string if present.
 * Supports both single-level (e.g. chat_avatars/xxx) and nested paths (e.g. samvox/avatars/xxx).
 */
const extractPublicIdFromUrl = (url) => {
  if (!url || typeof url !== "string") return "";
  if (!url.startsWith("http://") && !url.startsWith("https://")) return "";
  try {
    const uploadIndex = url.indexOf("/upload/");
    if (uploadIndex !== -1) {
      let pathAfterUpload = url.substring(uploadIndex + 8);
      // Strip optional transformations and version: e.g. "w_200,h_200/v1612345/" or "v1/"
      pathAfterUpload = pathAfterUpload.replace(/^(?:[^\/]+\/)*?(?:v\d+\/)/, "");
      const lastDot = pathAfterUpload.lastIndexOf(".");
      return lastDot !== -1 ? pathAfterUpload.substring(0, lastDot) : pathAfterUpload;
    }

    const urlParts = url.split("/");
    const filenameWithExtension = urlParts[urlParts.length - 1];
    if (!filenameWithExtension) return "";
    const publicId = filenameWithExtension.includes(".")
      ? filenameWithExtension.substring(0, filenameWithExtension.lastIndexOf("."))
      : filenameWithExtension;
    const folder = urlParts[urlParts.length - 2] || "";
    return folder ? `${folder}/${publicId}` : publicId;
  } catch {
    return "";
  }
};

/**
 * Handles the database persistence, old media deletion, and caching logic for both Avatars and Cover Images.
 * Stores both URL and public ID, and uses the stored public ID when queueing deletion of old media.
 */
const updateUserMediaField = async (userId, field, newUrl, newPublicId = "") => {
  const user = await UserRepository.findById(userId);
  if (!user) {
    // 🔥 FIXED: Mapped to 404 and USER_001
    throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
  }

  const publicIdField = field === "avatar" ? "avatarPublicId" : "coverImagePublicId";
  const oldUrl = user[field]; // dynamically accesses 'avatar' or 'coverImage'
  const oldPublicId = user[publicIdField];

  const updateData = { [field]: newUrl };
  if (newPublicId && typeof newPublicId === "string" && newPublicId.trim() !== "") {
    updateData[publicIdField] = newPublicId.trim();
  }

  const updatedUser = await UserRepository.updateUser(userId, updateData);

  // When replacing an existing image with a different one
  if (oldUrl && oldUrl !== newUrl) {
    if (oldPublicId && typeof oldPublicId === "string" && oldPublicId.trim() !== "") {
      logger.info(`🗑️ Queueing old user ${field} deletion for user ${userId}: ${oldPublicId.trim()}`);
      mediaQueue.add(JOBS.DELETE_MEDIA, {
        publicId: oldPublicId.trim(),
        resourceType: "image",
      })?.catch((err) => {
        logger.error(`❌ Failed to enqueue old user media deletion for user ${userId}: ${err.message}`);
      });
    } else if (oldUrl) {
      // Legacy fallback for records lacking a stored public ID
      logger.warn(`⚠️ User ${userId} has legacy ${field} URL without ${publicIdField}. Enqueueing legacy fallback deletion.`);
      mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: oldUrl })?.catch((err) => {
        logger.error(`❌ Failed to enqueue legacy user media deletion for user ${userId}: ${err.message}`);
      });
    }
  }

  await CacheService.refreshProfileCache(updatedUser);

  return updatedUser[field];
};

const UploadService = {
  // ==========================================
  // 1. Avatar Upload (Refactored using Helper)
  // ==========================================
  uploadAvatar: async (userId, fileOrUrl, body = {}) => {
    const avatarUrl = typeof fileOrUrl === "string"
      ? fileOrUrl
      : (fileOrUrl?.path || fileOrUrl?.secure_url || body?.avatarUrl);

    if (!avatarUrl) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Avatar is required.", [], ERROR_CODES.FILE_003);
    }

    const newPublicId = (typeof fileOrUrl === "object" && fileOrUrl !== null)
      ? (fileOrUrl.filename || fileOrUrl.public_id || fileOrUrl.publicId || "")
      : (body?.avatarPublicId || body?.publicId || extractPublicIdFromUrl(avatarUrl) || "");

    return await updateUserMediaField(userId, "avatar", avatarUrl, newPublicId);
  },

  // ==========================================
  // 2. Cover Image Upload (Refactored using Helper)
  // ==========================================
  uploadCoverImage: async (userId, file, body = {}) => {
    const coverUrl = file ? (file.path || file.secure_url) : body?.coverUrl;
    if (!coverUrl) {
      // 🔥 FIXED: Mapped to 400 and FILE_003 (FILE_MISSING)
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.COVER_IMAGE_REQUIRED, [], ERROR_CODES.FILE_003); 
    }
    
    const newPublicId = file
      ? (file.filename || file.public_id || file.publicId || "")
      : (body?.coverImagePublicId || body?.publicId || extractPublicIdFromUrl(coverUrl) || "");

    const updatedCoverUrl = await updateUserMediaField(userId, "coverImage", coverUrl, newPublicId);
    return { coverUrl: updatedCoverUrl };
  },

  // ==========================================
  // 3. Chat Media Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadChatMedia: async (userId, file, body) => {
    if (!file && !body.url) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.MEDIA_FILE_REQUIRED, [], ERROR_CODES.FILE_003); 
    }

    const cleanData = UploadDTO.toMediaAttachment(file, body);
    return UploadMapper.toUploadResponse(cleanData);
  },

  // ==========================================
  // 4. Voice Message Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadVoiceMessage: async (userId, file, body) => {
    if (!file && !body.audioUrl) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VOICE_FILE_REQUIRED, [], ERROR_CODES.FILE_003); 
    }

    const cleanData = UploadDTO.toMediaAttachment(file, { url: body.audioUrl, type: 'audio/mpeg' });
    const response = UploadMapper.toUploadResponse(cleanData);

    return {
      ...response,
      duration: body.duration || 0 
    };
  },

  // ==========================================
  // 5. Group Icon Upload (1-Step Flow: DB + Security)
  // ==========================================
  uploadGroupIcon: async (groupId, userId, file, body = {}) => {
    const iconUrl = file ? (file.path || file.secure_url) : body.iconUrl;
    if (!iconUrl) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.GROUP_ICON_REQUIRED, [], ERROR_CODES.FILE_003); 
    }

    const group = await GroupRepository.findById(groupId);
    if (!group) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001); 
    }

    // Security Check - Verify the uploading user is a creator or admin
    const isCreator = group.creator && (group.creator._id ? group.creator._id.toString() : group.creator.toString()) === userId.toString();
    const isAdmin = isCreator || (group.admins && group.admins.some(adminId => (adminId._id ? adminId._id.toString() : adminId.toString()) === userId.toString()));
    if (!isAdmin) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.GROUP_ADMIN_ICON_ERROR, [], ERROR_CODES.GROUP_013);
    }

    const oldIconUrl = group.avatar; 
    const oldAvatarPublicId = group.avatarPublicId;

    // Extract publicId from upload metadata
    const newAvatarPublicId = file
      ? (file.filename || file.public_id || file.publicId || "")
      : (body.avatarPublicId || body.publicId || "");

    const updateData = {
      avatar: iconUrl,
      avatarPublicId: newAvatarPublicId || "",
    };

    logger.info(`🖼️ Updating group icon for group ${groupId}: avatar=${iconUrl}, avatarPublicId=${updateData.avatarPublicId}`);
    const updatedGroup = await GroupRepository.updateGroup(groupId, updateData);

    if (!updatedGroup) {
      logger.error(`❌ Persistence failure: Failed to update group icon for group ${groupId}`);
      throw new ApiError(STATUS_CODES.INTERNAL_SERVER_ERROR, "Failed to persist group avatar", [], ERROR_CODES.GROUP_001);
    }

    // When replacing an old avatar, trigger deletion of the old asset
    if (oldIconUrl && oldIconUrl !== iconUrl) {
      if (oldAvatarPublicId && oldAvatarPublicId.trim() !== "") {
        logger.info(`🗑️ Queueing old group avatar deletion for group ${groupId}: ${oldAvatarPublicId}`);
        mediaQueue.add(JOBS.DELETE_MEDIA, {
          publicId: oldAvatarPublicId.trim(),
          resourceType: "image",
        })?.catch((err) => {
          logger.error(`❌ Failed to enqueue old group avatar deletion for group ${groupId}: ${err.message}`);
        });
      } else {
        logger.info(`🗑️ Queueing legacy old group avatar deletion for group ${groupId}: ${oldIconUrl}`);
        mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, {
          publicId: oldIconUrl,
          resourceType: "image",
        })?.catch((err) => {
          logger.error(`❌ Failed to enqueue legacy old group avatar deletion for group ${groupId}: ${err.message}`);
        });
      }
    }

    return { url: updatedGroup.avatar };
  },

  // ==========================================
  // 6. Message Attachment Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadAttachment: async (userId, file, body) => {
    if (!file && !body.url) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.ATTACHMENT_REQUIRED, [], ERROR_CODES.FILE_003); 
    }

    const cleanData = UploadDTO.toMediaAttachment(file, body);
    return UploadMapper.toUploadResponse(cleanData);
  },

  // ==========================================
  // 7. Multiple Media Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadMultipleMedia: async (userId, files, body) => {
    if (!files || files.length === 0) {
      // 🔥 FIXED: Mapped to FILE_003 (FILE_MISSING)
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.NO_FILES_PROVIDED, [], ERROR_CODES.FILE_003); 
    }

    return files.map(file => {
      const cleanData = UploadDTO.toMediaAttachment(file, {});
      return UploadMapper.toUploadResponse(cleanData);
    });
  }
};

module.exports = UploadService;