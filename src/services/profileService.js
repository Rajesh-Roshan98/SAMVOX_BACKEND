const ProfileRepository = require("../repositories/profileRepository");
const ProfileMapper = require("../mappers/profileMapper");
const ProfileDTO = require("../dto/profile.dto"); 

// 🔥 Imported your dedicated Error class
const ApiError = require("../utils/ApiError");

// 🔥 The Ultimate Abstraction: ProfileService now ONLY talks to CacheService
const CacheService = require("./cacheService");
const cacheKeys = require("../cache/cacheKeys");
const logger = require("../config/loggerConfig");

const { PROFILE_CACHE_TTL } = require("../constants/appConstants");

const ProfileService = {
  // ==========================================
  // Your Existing Code (Untouched Logic, Updated Errors)
  // ==========================================
  getCompleteProfile: async (userId) => {
    const profileData = await ProfileRepository.getCompleteProfile(userId);
    
    if (!profileData) {
      throw new ApiError(404, "User profile not found");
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
      throw new ApiError(404, "User profile not found");
    }

    // 🔥 Updated to new Mapper naming
    const profileDTO = ProfileMapper.toPrivateProfile(user);
    // 🔥 Delegated to CacheService
    await CacheService.set(cacheKey, profileDTO, PROFILE_CACHE_TTL); 

    logger.info(`🟡 Profile DB hit for user: ${userId}`);
    return profileDTO;
  },

  updateProfile: async (userId, bodyData) => {
    const { username } = bodyData;

    // 🔥 P4 FIX: Fetch current user to prevent redundant DB lookups if username hasn't changed
    const currentUser = await ProfileRepository.getProfileById(userId);
    if (!currentUser) {
      throw new ApiError(404, "User not found");
    }

    // 🔥 P4 FIX: Only check uniqueness if the username is actually different
    if (username !== undefined && username !== currentUser.username) {
      const existingUser = await ProfileRepository.checkUsernameExists(username);
      if (existingUser) {
        throw new ApiError(409, "Username already exists");
      }
    }

    const updatePayload = ProfileDTO.toUpdateProfile(bodyData);

    // 🔥 OPTIMIZATION: 1 DB call instead of 2! 
    // We get both the old and new user states simultaneously.
    const result = await ProfileRepository.updateProfileWithOldData(userId, updatePayload);
    
    if (!result) {
      throw new ApiError(404, "User not found or error updating profile");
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
      throw new ApiError(404, "User not found");
    }

    // 🔥 Updated to new Mapper naming
    const profileDTO = ProfileMapper.toPublicProfile(user); 
    // 🔥 Delegated to CacheService
    await CacheService.set(cacheKey, profileDTO, PROFILE_CACHE_TTL); 

    return profileDTO;
  },

  deleteAvatar: async (userId) => {
    const updatedUser = await ProfileRepository.updateProfileById(userId, { avatar: "" });
    
    if (!updatedUser) {
      throw new ApiError(404, "User not found");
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