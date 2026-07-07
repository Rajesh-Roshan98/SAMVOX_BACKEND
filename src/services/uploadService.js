const UserRepository = require("../repositories/userRepository");
const GroupRepository = require("../repositories/groupRepository"); 
const CloudinaryService = require("./cloudinaryService");
const ApiError = require("../utils/ApiError");

// Caching imports
const { redisClient, getRedisStatus } = require("../cache/redisClient");
const cacheKeys = require("../cache/cacheKeys");

// Standardization Pipeline (The Bridge)
const UploadDTO = require("../dto/upload.dto");
const UploadMapper = require("../mappers/uploadMapper");

/**
 * 🔥 NEW: Private Helper Function (DRY Principle)
 * Handles the identical database, deletion, and caching logic for both Avatars and Cover Images.
 */
const updateUserMediaField = async (userId, field, newUrl) => {
  const user = await UserRepository.findById(userId);
  if (!user) throw new ApiError(404, "User not found");

  const oldUrl = user[field]; // dynamically accesses 'avatar' or 'coverImage'
  const updatedUser = await UserRepository.updateUser(userId, { [field]: newUrl });

  if (oldUrl && oldUrl !== newUrl) {
    CloudinaryService.deleteFile(oldUrl).catch(err => console.error(err));
  }

  if (getRedisStatus() === "Connected") {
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
    if (!coverUrl) throw new ApiError(400, "Cover image is required"); 
    
    // 🔥 UPDATED: 95% of the old code replaced by this single helper call
    const updatedCoverUrl = await updateUserMediaField(userId, "coverImage", coverUrl);
    return { coverUrl: updatedCoverUrl };
  },

  // ==========================================
  // 3. Chat Media Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadChatMedia: async (userId, file, body) => {
    if (!file && !body.url) throw new ApiError(400, "Media file is required"); 

    const cleanData = UploadDTO.toMediaAttachment(file, body);
    return UploadMapper.toUploadResponse(cleanData);
  },

  // ==========================================
  // 4. Voice Message Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadVoiceMessage: async (userId, file, body) => {
    if (!file && !body.audioUrl) throw new ApiError(400, "Voice file is required"); 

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
    if (!iconUrl) throw new ApiError(400, "Group icon is required"); 

    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(404, "Group not found"); 

    // 🔥 NEW: Security Check - Verify the uploading user is an admin
    const isAdmin = group.admins && group.admins.some(adminId => adminId.toString() === userId.toString());
    if (!isAdmin) {
      throw new ApiError(403, "Only group admins can update icon");
    }

    const oldIconUrl = group.avatar; 
    
    const updatedGroup = await GroupRepository.updateGroup(groupId, { avatar: iconUrl });

    if (oldIconUrl && oldIconUrl !== iconUrl) {
      CloudinaryService.deleteFile(oldIconUrl).catch(err => console.error(err));
    }

    return { url: updatedGroup.avatar };
  },

  // ==========================================
  // 6. Message Attachment Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadAttachment: async (userId, file, body) => {
    if (!file && !body.url) throw new ApiError(400, "Attachment file is required"); 

    const cleanData = UploadDTO.toMediaAttachment(file, body);
    return UploadMapper.toUploadResponse(cleanData);
  },

  // ==========================================
  // 7. Multiple Media Upload (2-Step Flow: DTO Pipeline)
  // ==========================================
  uploadMultipleMedia: async (userId, files, body) => {
    if (!files || files.length === 0) {
      throw new ApiError(400, "No files provided"); 
    }

    return files.map(file => {
      const cleanData = UploadDTO.toMediaAttachment(file, {});
      return UploadMapper.toUploadResponse(cleanData);
    });
  }
};

module.exports = UploadService;