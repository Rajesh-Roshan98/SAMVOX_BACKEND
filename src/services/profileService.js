const ProfileRepository = require("../repositories/profileRepository");
const SettingsRepository = require("../repositories/settingsRepository");
const ProfileMapper = require("../mappers/profileMapper");
const ProfileDTO = require("../dto/profile.dto");

// 🔥 Imported your dedicated Error class
const ApiError = require("../utils/ApiError");

// 🔥 NEW: Imported your constants for bulletproof error handling
const { STATUS_CODES, ERROR_CODES, APP_CONSTANTS, JOBS, API_MESSAGES } = require("../constants");

// 🔥 The Ultimate Abstraction: ProfileService now ONLY talks to CacheService
const CacheService = require("./cacheService");
const cacheKeys = require("../cache/cacheKeys");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Imported the mediaQueue for background image deletion
const { mediaQueue } = require("../queues/mediaQueue");

const ProfileService = {
  // ==========================================
  // Your Existing Code (Untouched Logic, Updated Errors)
  // ==========================================
  getCompleteProfile: async (userId) => {
    const profileData = await ProfileRepository.getCompleteProfile(userId);
    
    if (!profileData) {
      // 🔥 FIXED: Mapped to constants!
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 Updated to new Mapper naming (handles settings internally now)
    return ProfileMapper.toPrivateProfile(profileData);
  },

  // ==========================================
  // Refactored Methods 
  // ==========================================

  getMyProfile: async (userId) => {
    const cacheKey = cacheKeys.getPrivateProfileKey(userId);

    // 🔥 Delegated to CacheService
    const cachedProfile = await CacheService.get(cacheKey);
    if (cachedProfile) {
      logger.info(`🟢 Profile cache hit for user: ${userId}`);
      return cachedProfile; 
    }

    const user = await ProfileRepository.getProfileById(userId);
    if (!user) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 Updated to new Mapper naming
    const profileDTO = ProfileMapper.toPrivateProfile(user);
    // 🔥 Delegated to CacheService
    await CacheService.set(cacheKey, profileDTO, APP_CONSTANTS.TTL.ONE_HOUR); 

    logger.info(`🟡 Profile DB hit for user: ${userId}`);
    return profileDTO;
  },

  updateProfile: async (userId, bodyData) => {
    const { username } = bodyData;

    // 🔥 P4 FIX: Fetch current user to prevent redundant DB lookups if username hasn't changed
    const currentUser = await ProfileRepository.getProfileById(userId);
    if (!currentUser) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 P4 FIX: Only check uniqueness if the username is actually different (Case-Insensitive)
    const currentUsernameLower = currentUser.username?.toLowerCase() || "";
    if (username !== undefined && username.toLowerCase() !== currentUsernameLower) {
      const existingUser = await ProfileRepository.checkUsernameExists(username);
      if (existingUser) {
        // 🔥 FIXED: Correctly maps to 409 Conflict and PROFILE_002
        throw new ApiError(STATUS_CODES.CONFLICT, API_MESSAGES.USERNAME_TAKEN, [], ERROR_CODES.PROFILE_002);
      }
    }

    const updatePayload = ProfileDTO.toUpdateProfile(bodyData);

    // 🔥 OPTIMIZATION: 1 DB call instead of 2! 
    // We get both the old and new user states simultaneously.
    const result = await ProfileRepository.updateProfileWithOldData(userId, updatePayload);
    
    if (!result) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    const { oldUser, updatedUser } = result;

    const formattedProfile = ProfileMapper.toPrivateProfile(updatedUser);

    // 🔥 Delegated to CacheService    
    await CacheService.refreshProfileCache(userId, formattedProfile, oldUser.username);

    // 🔥 P4 FIX: Structured logging (Production Standard)
    logger.info({ userId, action: "PROFILE_UPDATED" });
    
    // 🔥 Updated to new Mapper naming
    return formattedProfile;
  },

  getUserProfile: async (username) => {
    const normalizedUsername = username.trim().toLowerCase();
    const cacheKey = cacheKeys.getPublicProfileKey(normalizedUsername);

    const cachedProfile = await CacheService.get(cacheKey);
    if (cachedProfile) {
      return cachedProfile;
    }

    const user = await ProfileRepository.getProfileByUsername(normalizedUsername);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    const privacySettings = await SettingsRepository.findByUserId(user._id);
    const privacy = privacySettings?.privacy || {};
    const sanitizedUser = { ...user };
    if (privacy.profilePhotoVisibility === "nobody") sanitizedUser.avatar = "";
    if (privacy.bioVisibility === "nobody") sanitizedUser.bio = "";

    const profileDTO = ProfileMapper.toPublicProfile(sanitizedUser);
    await CacheService.set(cacheKey, profileDTO, APP_CONSTANTS.TTL.ONE_HOUR);

    return profileDTO;
  },

  deleteAvatar: async (userId) => {
    logger.info(`👤 Avatar deletion requested for user: ${userId}`);

    // 1. Fetch the user first to retrieve current stored avatar metadata
    const currentUser = await ProfileRepository.getProfileById(userId);
    if (!currentUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    const oldAvatarPublicId = currentUser.avatarPublicId;

    // 2. Clear both avatar URL and avatarPublicId in the database
    const updatedUser = await ProfileRepository.updateProfileById(userId, {
      avatar: "",
      avatarPublicId: "",
    });
    
    if (!updatedUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.PROFILE_001);
    }

    // 3. Hand the exact stored Cloudinary identifier to Phase 2 mediaQueue
    // Preserves folder prefixes and does NOT guess identifiers from URLs
    if (oldAvatarPublicId && typeof oldAvatarPublicId === "string" && oldAvatarPublicId.trim() !== "") {
      logger.info(`🗑️ Queueing avatar deletion for user ${userId} with publicId: ${oldAvatarPublicId.trim()}`);
      mediaQueue.add(JOBS.DELETE_MEDIA, {
        publicId: oldAvatarPublicId.trim(),
        resourceType: "image",
      })?.catch((err) => {
        logger.error(
          `❌ Failed to enqueue avatar deletion for user ${userId}: ${err.message}`
        );
      });
    } else if (currentUser.avatar) {
      logger.warn(`⚠️ User ${userId} has legacy avatar URL without avatarPublicId. Skipping Cloudinary deletion to avoid guessing identifiers.`);
    }

    const formattedProfile = ProfileMapper.toPrivateProfile(updatedUser);

    // Delegated to CacheService
    await CacheService.refreshProfileCache(userId, formattedProfile);
    
    logger.info({ userId, action: "AVATAR_DELETED" });

    return formattedProfile;
  }
};

module.exports = ProfileService;