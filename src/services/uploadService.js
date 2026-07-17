const UserRepository = require("../repositories/userRepository");
const GroupRepository = require("../repositories/groupRepository"); 
const CloudinaryService = require("./cloudinaryService");
const ApiError = require("../utils/ApiError");

// 🔥 NEW: Imported your constants for bulletproof error handling
const { STATUS_CODES, ERROR_CODES, JOBS, REDIS_STATUS } = require("../constants");

// Caching imports
const { redisClient, getRedisStatus } = require("../cache/redisClient");
const cacheKeys = require("../cache/cacheKeys");

// Standardization Pipeline (The Bridge)
const UploadDTO = require("../dto/upload.dto");
const UploadMapper = require("../mappers/uploadMapper");

// 🔥 NEW: Imported the mediaQueue for background image deletion
const { mediaQueue } = require("../queues/mediaQueue");

/**
 * 🔥 NEW: Private Helper Function (DRY Principle)
 * Handles the identical database, deletion, and caching logic for both Avatars and Cover Images.
 */
const updateUserMediaField = async (userId, field, newUrl) => {
  const user = await UserRepository.findById(userId);
  if (!user) {
    // 🔥 FIXED: Mapped to 404 and USER_001
    throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found", [], ERROR_CODES.USER_001);
  }

  const oldUrl = user[field]; // dynamically accesses 'avatar' or 'coverImage'
  const updatedUser = await UserRepository.updateUser(userId, { [field]: newUrl });

  if (oldUrl && oldUrl !== newUrl) {
    // 🔥 NEW: Hand the old image to the queue to be destroyed in the background
    const publicId = oldUrl.split('/').pop().split('.')[0]; 
    mediaQueue.add(JOBS.DELETE_AVATAR, { publicId }); // Applied JOBS constant
  }

  // Applied REDIS_STATUS constant to ensure cache clears properly
  if (getRedisStatus() === REDIS_STATUS.CONNECTED) {
    await redisClient.del(cacheKeys.getPrivateProfileKey(userId));
    if (user.username) {
      await redisClient.del(cacheKeys.getPublicProfileKey(user.username));
    }
  }

  return updatedUser[field];
};

const UploadService = {
  // ==========================================
  // 1. Avatar Upload (Refactored using Helper)
  // ==========================================
  uploadAvatar: async (userId, avatarUrl) => {
    // 🔥 UPDATED: Removed updateUserAvatar and delegates directly to the helper
    return await updateUserMediaField(userId, "avatar", avatarUrl);
  },

  // ==========================================
  // 2. Cover Image Upload (Refactored using Helper)
  // ==========================================
  uploadCoverImage: async (userId, file, body) => {
    const coverUrl = file ? file.path : body.coverUrl;
    if (!coverUrl) {
      // 🔥 FIXED: Mapped to 400 and FILE_003 (FILE_MISSING)
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Cover image is required", [], ERROR_CODES.FILE_003); 
    }
    
    // 🔥 UPDATED: 95% of the old code replaced by this single helper call
    const updatedCoverUrl = await updateUserMediaField(userId, "coverImage", coverUrl);
    return { coverUrl: updatedCoverUrl };
  },

  // ==========================================
  // 3. Chat Media Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadChatMedia: async (userId, file, body) => {
    if (!file && !body.url) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Media file is required", [], ERROR_CODES.FILE_003); 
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
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Voice file is required", [], ERROR_CODES.FILE_003); 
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
  uploadGroupIcon: async (groupId, userId, file, body) => {
    const iconUrl = file ? file.path : body.iconUrl;
    if (!iconUrl) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Group icon is required", [], ERROR_CODES.FILE_003); 
    }

    const group = await GroupRepository.findById(groupId);
    if (!group) {
      // 🔥 FIXED: Mapped to CHAT_001 (Chat/Group Not Found)
      throw new ApiError(STATUS_CODES.NOT_FOUND, "Group not found", [], ERROR_CODES.CHAT_001); 
    }

    // 🔥 NEW: Security Check - Verify the uploading user is an admin
    const isAdmin = group.admins && group.admins.some(adminId => adminId.toString() === userId.toString());
    if (!isAdmin) {
      // 🔥 FIXED: Mapped to 403 Forbidden and CHAT_002 (Not A Member/Admin)
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Only group admins can update icon", [], ERROR_CODES.CHAT_002);
    }

    const oldIconUrl = group.avatar; 
    
    const updatedGroup = await GroupRepository.updateGroup(groupId, { avatar: iconUrl });

    if (oldIconUrl && oldIconUrl !== iconUrl) {
      // 🔥 NEW: Hand the old group icon to the queue to be destroyed in the background
      const publicId = oldIconUrl.split('/').pop().split('.')[0];
      mediaQueue.add(JOBS.DELETE_AVATAR, { publicId }); // Applied JOBS constant
    }

    return { url: updatedGroup.avatar };
  },

  // ==========================================
  // 6. Message Attachment Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadAttachment: async (userId, file, body) => {
    if (!file && !body.url) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Attachment file is required", [], ERROR_CODES.FILE_003); 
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
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "No files provided", [], ERROR_CODES.FILE_003); 
    }

    return files.map(file => {
      const cleanData = UploadDTO.toMediaAttachment(file, {});
      return UploadMapper.toUploadResponse(cleanData);
    });
  }
};

module.exports = UploadService;