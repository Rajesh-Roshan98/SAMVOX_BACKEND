const mongoose = require("mongoose"); 
const User = require("../models/User"); 
const { redisClient, getRedisStatus } = require("../cache/redisClient");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const logger = require("../config/loggerConfig");

const cacheKeys = require("../cache/cacheKeys"); 
const profileMapper = require("../mappers/profileMapper"); 

const CACHE_TTL = 3600; 

const VALID_STATUSES = ["Online", "Offline", "Busy", "Away"];

// 🔥 Single Source of Truth for Redis Availability
const isRedisAvailable = () => getRedisStatus() === "Connected";

// ==========================================
// Redis Helper Functions (Brought over for standalone functionality)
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
// @route   PATCH /api/v1/users/status
// @desc    Update online status
// ==========================================
const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json(new ApiResponse(400, null, "Invalid status value"));
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { status } },
    { new: true }
  ).select("-password -__v");

  if (!updatedUser) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  await refreshProfileCache(updatedUser);
  logger.info(`User ${req.user._id} updated status to ${status}`);

  return res.status(200).json(
    new ApiResponse(200, profileMapper.toProfileDTO(updatedUser), `Status updated to ${status}`)
  );
});

// ==========================================
// @route   POST /api/v1/users/block
// @desc    Block or Unblock a user
// ==========================================
const blockUser = asyncHandler(async (req, res) => {
  const { targetUserId } = req.body;
  const userId = req.user._id;

  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    return res.status(400).json(new ApiResponse(400, null, "Invalid user id"));
  }

  if (userId.toString() === targetUserId) {
    return res.status(400).json(new ApiResponse(400, null, "You cannot block yourself"));
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    return res.status(404).json(new ApiResponse(404, null, "Target user not found"));
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }
  
  // Safe array comparison
  const isBlocked = (user.blockedUsers || []).some(id => id.toString() === targetUserId);
  
  const updateQuery = isBlocked 
    ? { $pull: { blockedUsers: targetUserId } } 
    : { $addToSet: { blockedUsers: targetUserId } };

  const updatedUser = await User.findByIdAndUpdate(userId, updateQuery, { new: true }).select("-password -__v");

  if (!updatedUser) {
    return res.status(404).json(new ApiResponse(404, null, "Error updating block status"));
  }

  await cacheProfile(cacheKeys.getPrivateProfileKey(userId), profileMapper.toProfileDTO(updatedUser));
  
  logger.info(`User ${userId} ${isBlocked ? 'unblocked' : 'blocked'} user ${targetUserId}`);

  return res.status(200).json(
    new ApiResponse(200, profileMapper.toProfileDTO(updatedUser), isBlocked ? "User unblocked successfully" : "User blocked successfully")
  );
});

module.exports = {
  updateStatus,
  blockUser
};