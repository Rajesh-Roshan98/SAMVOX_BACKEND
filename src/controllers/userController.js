const mongoose = require("mongoose"); 
const User = require("../models/User"); // 🔥 FIXED: Imported the User model so findByIdAndUpdate works
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const logger = require("../config/loggerConfig");
const SanitizeData = require("../utils/sanitizeData");
const { STATUS_CODES, API_MESSAGES } = require("../constants");

const profileMapper = require("../mappers/profileMapper"); 
const CacheService = require("../services/cacheService"); // 🔥 FIXED: Single Source of Truth for caching

const VALID_STATUSES = ["online", "offline", "busy", "away"];

// ==========================================
// Caching Delegation
// ==========================================
// 🔥 Wraps the cache invalidation. If you haven't written `invalidateUserCache` 
// in CacheService yet, the optional chaining (?.) prevents it from crashing!
const refreshProfileCache = async (user) => {
  if (user._id) {
    await CacheService.invalidateUserCache?.(user._id);
  }
};

// ==========================================
// @route   PATCH /api/v1/users/status
// @desc    Update online status
// ==========================================
const updateStatus = asyncHandler(async (req, res) => {
  const rawStatus = req.body?.status ? String(req.body.status).trim().toLowerCase() : "";
  const status = SanitizeData.escapeHtml(rawStatus);

  if (!VALID_STATUSES.includes(status)) {
    return res.status(STATUS_CODES.BAD_REQUEST).json(
      new ApiResponse(STATUS_CODES.BAD_REQUEST, null, "Invalid status value")
    );
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { status } },
    { new: true }
  ).select("-password -__v");

  if (!updatedUser) {
    return res.status(STATUS_CODES.NOT_FOUND).json(
      new ApiResponse(STATUS_CODES.NOT_FOUND, null, API_MESSAGES.NOT_FOUND)
    );
  }

  await refreshProfileCache(updatedUser);
  logger.info(`User ${req.user._id} updated status to ${status}`);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, profileMapper.toProfileDTO(updatedUser), `Status updated to ${status}`)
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
    return res.status(STATUS_CODES.BAD_REQUEST).json(
      new ApiResponse(STATUS_CODES.BAD_REQUEST, null, "Invalid user id")
    );
  }

  if (userId.toString() === targetUserId) {
    return res.status(STATUS_CODES.BAD_REQUEST).json(
      new ApiResponse(STATUS_CODES.BAD_REQUEST, null, "You cannot block yourself")
    );
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    return res.status(STATUS_CODES.NOT_FOUND).json(
      new ApiResponse(STATUS_CODES.NOT_FOUND, null, "Target user not found")
    );
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(STATUS_CODES.NOT_FOUND).json(
      new ApiResponse(STATUS_CODES.NOT_FOUND, null, API_MESSAGES.NOT_FOUND)
    );
  }
  
  // Safe array comparison
  const isBlocked = (user.blockedUsers || []).some(id => id.toString() === targetUserId);
  
  const updateQuery = isBlocked 
    ? { $pull: { blockedUsers: targetUserId } } 
    : { $addToSet: { blockedUsers: targetUserId } };

  const updatedUser = await User.findByIdAndUpdate(userId, updateQuery, { new: true }).select("-password -__v");

  if (!updatedUser) {
    return res.status(STATUS_CODES.NOT_FOUND).json(
      new ApiResponse(STATUS_CODES.NOT_FOUND, null, "Error updating block status")
    );
  }

  // 🔥 Swapped the manual cache function to the uniform CacheService wrapper
  await refreshProfileCache(updatedUser);
  
  logger.info(`User ${userId} ${isBlocked ? 'unblocked' : 'blocked'} user ${targetUserId}`);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(
      STATUS_CODES.OK, 
      profileMapper.toProfileDTO(updatedUser), 
      isBlocked ? "User unblocked successfully" : "User blocked successfully"
    )
  );
});

module.exports = {
  updateStatus,
  blockUser
};