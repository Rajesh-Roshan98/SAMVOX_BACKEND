const ProfileRepository = require("../repositories/profileRepository");
const ProfileMapper = require("../mappers/profileMapper");
const ProfileDTO = require("../dto/profile.dto"); 

// 🔥 Imported your dedicated Error class
const ApiError = require("../utils/ApiError");

// 🔥 NEW: Imported your constants for bulletproof error handling
const { STATUS_CODES, ERROR_CODES, APP_CONSTANTS, JOBS } = require("../constants");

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
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User profile not found", [], ERROR_CODES.PROFILE_001);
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
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User profile not found", [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 Updated to new Mapper naming
    const profileDTO = ProfileMapper.toPrivateProfile(user);
    // 🔥 Delegated to CacheService
    await CacheService.set(cacheKey, profileDTO, APP_CONSTANTS.PROFILE_CACHE_TTL); 

    logger.info(`🟡 Profile DB hit for user: ${userId}`);
    return profileDTO;
  },

  updateProfile: async (userId, bodyData) => {
    const { username } = bodyData;

    // 🔥 P4 FIX: Fetch current user to prevent redundant DB lookups if username hasn't changed
    const currentUser = await ProfileRepository.getProfileById(userId);
    if (!currentUser) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found", [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 P4 FIX: Only check uniqueness if the username is actually different (Case-Insensitive)
    if (username !== undefined && username.toLowerCase() !== currentUser.username.toLowerCase()) {
      const existingUser = await ProfileRepository.checkUsernameExists(username);
      if (existingUser) {
        // 🔥 FIXED: Correctly maps to 409 Conflict and PROFILE_002
        throw new ApiError(STATUS_CODES.CONFLICT, "Username already exists", [], ERROR_CODES.PROFILE_002);
      }
    }

    const updatePayload = ProfileDTO.toUpdateProfile(bodyData);

    // 🔥 OPTIMIZATION: 1 DB call instead of 2! 
    // We get both the old and new user states simultaneously.
    const result = await ProfileRepository.updateProfileWithOldData(userId, updatePayload);
    
    if (!result) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found or error updating profile", [], ERROR_CODES.PROFILE_001);
    }

    const { oldUser, updatedUser } = result;

    // 🔥 Delegated to CacheService
    await CacheService.refreshProfileCache(updatedUser);
    
    // We check the oldUser's username to see if we need to clear the public cache
    if (oldUser.username && oldUser.username !== updatedUser.username) {
      // 🔥 Delegated to CacheService
      await CacheService.delete(cacheKeys.getPublicProfileKey(oldUser.username));
    }

    // 🔥 P4 FIX: Structured logging (Production Standard)
    logger.info({ userId, action: "PROFILE_UPDATED" });
    
    // 🔥 Updated to new Mapper naming
    return ProfileMapper.toPrivateProfile(updatedUser);
  },

  getUserProfile: async (username) => {
    const cacheKey = cacheKeys.getPublicProfileKey(username);

    // 🔥 Delegated to CacheService
    const cachedProfile = await CacheService.get(cacheKey);
    if (cachedProfile) {
      return cachedProfile;
    }

    const user = await ProfileRepository.getProfileByUsername(username);
    if (!user) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found", [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 Updated to new Mapper naming
    const profileDTO = ProfileMapper.toPublicProfile(user); 
    // 🔥 Delegated to CacheService
    await CacheService.set(cacheKey, profileDTO, APP_CONSTANTS.PROFILE_CACHE_TTL); 

    return profileDTO;
  },

  deleteAvatar: async (userId) => {
    // 🔥 NEW: Fetch the user FIRST to get their current avatar URL before we delete it
    const currentUser = await ProfileRepository.getProfileById(userId);
    const oldAvatarUrl = currentUser?.avatar;

    const updatedUser = await ProfileRepository.updateProfileById(userId, { avatar: "" });
    
    if (!updatedUser) {
      // 🔥 FIXED
      throw new ApiError(STATUS_CODES.NOT_FOUND, "User not found", [], ERROR_CODES.PROFILE_001);
    }

    // 🔥 NEW: Hand the old image to the queue to be destroyed in the background
    if (oldAvatarUrl) {
      const publicId = oldAvatarUrl.split('/').pop().split('.')[0];
      mediaQueue.add(JOBS.DELETE_AVATAR, { publicId }); // Applied JOBS constant
    }

    // 🔥 Delegated to CacheService
    await CacheService.refreshProfileCache(updatedUser);
    
    // 🔥 P4 FIX: Structured logging (Production Standard)
    logger.info({ userId, action: "AVATAR_DELETED" });

    // 🔥 Updated to new Mapper naming
    return ProfileMapper.toPrivateProfile(updatedUser);
  }
};

module.exports = ProfileService;