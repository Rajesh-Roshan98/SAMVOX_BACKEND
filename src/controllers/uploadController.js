const User = require("../models/User"); 
const { redisClient, getRedisStatus } = require("../cache/redisClient");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const logger = require("../config/loggerConfig");

const cacheKeys = require("../cache/cacheKeys"); 
const profileMapper = require("../mappers/profileMapper"); 

const CACHE_TTL = 3600; 

// 🔥 Single Source of Truth for Redis Availability
const isRedisAvailable = () => getRedisStatus() === "Connected";

// ==========================================
// Redis Helper Functions (Required for Cache Invalidation)
// ==========================================
const cacheProfile = async (key, data) => {
  if (!isRedisAvailable()) return;

  try {
    await redisClient.setEx(key, CACHE_TTL, JSON.stringify(data));
  } catch (err) {
    logger.warn(`⚠️ Redis cache write failed: ${err.message}`);
  }
};

const deleteCache = async (key) => {
  if (!isRedisAvailable()) return;

  try {
    await redisClient.del(key);
  } catch (err) {
    logger.warn(`⚠️ Redis cache delete failed: ${err.message}`);
  }
};

const refreshProfileCache = async (user) => {
  await cacheProfile(cacheKeys.getPrivateProfileKey(user._id), profileMapper.toProfileDTO(user));

  if (user.username) {
    await deleteCache(cacheKeys.getPublicProfileKey(user.username));
  }
};

// ==========================================
// @route   PATCH /api/v1/upload/avatar
// @desc    Upload/Update Profile Picture explicitly
// ==========================================
const uploadAvatar = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { avatarUrl } = req.body; 

  if (!avatarUrl) {
    return res.status(400).json(new ApiResponse(400, null, "Avatar URL is required"));
  }

  // 🔥 FIX 3: Validating Avatar URL
  try {
    new URL(avatarUrl);
  } catch {
    return res.status(400).json(new ApiResponse(400, null, "Invalid avatar URL"));
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: { avatar: avatarUrl } },
    { new: true }
  ).select("-password -__v");

  if (!updatedUser) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  await refreshProfileCache(updatedUser);
  logger.info(`User ${userId} uploaded a new avatar`);

  return res.status(200).json(
    new ApiResponse(200, profileMapper.toProfileDTO(updatedUser), "Avatar uploaded successfully")
  );
});

module.exports = {
  uploadAvatar
};