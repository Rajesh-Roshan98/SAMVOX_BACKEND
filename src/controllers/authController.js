const User = require("../models/User"); 
const { redisClient, getRedisStatus } = require("../cache/redisClient");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const logger = require("../config/loggerConfig");
const bcrypt = require("bcryptjs"); 

const cacheKeys = require("../cache/cacheKeys"); 

// 🔥 Single Source of Truth for Redis Availability
const isRedisAvailable = () => getRedisStatus() === "Connected";

// ==========================================
// Redis Helper Function (Brought over for standalone functionality)
// ==========================================
const deleteCache = async (key) => {
  if (!isRedisAvailable()) return;

  try {
    await redisClient.del(key);
  } catch (err) {
    logger.warn(`⚠️ Redis cache delete failed: ${err.message}`);
  }
};

// ==========================================
// @route   PATCH /api/v1/auth/password
// @desc    Change user password securely
// ==========================================
const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword, confirmPassword } = req.body;
  const userId = req.user._id;

  if (!oldPassword || !newPassword || !confirmPassword) {
    return res.status(400).json(new ApiResponse(400, null, "All password fields are required"));
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json(new ApiResponse(400, null, "New passwords do not match"));
  }

  // 🔥 FIX 2: Password Reuse Prevention
  if (oldPassword === newPassword) {
    return res.status(400).json(new ApiResponse(400, null, "New password must be different"));
  }

  const passwordRegex = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}$/;
  if (!passwordRegex.test(newPassword)) {
    return res.status(400).json(
      new ApiResponse(400, null, "Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, and a number")
    );
  }

  const user = await User.findById(userId).select("+password"); 
  
  if (!user) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }
  
  const isMatch = await bcrypt.compare(oldPassword, user.password);
  if (!isMatch) {
    return res.status(401).json(new ApiResponse(401, null, "Incorrect old password"));
  }

  user.password = newPassword;
  await user.save();

  logger.info(`User ${userId} changed their password`);

  return res.status(200).json(new ApiResponse(200, null, "Password changed successfully"));
});

// ==========================================
// @route   DELETE /api/v1/auth/account
// @desc    Soft delete user account
// ==========================================
const deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const deletedUser = await User.findByIdAndUpdate(
    userId,
    { $set: { isDeleted: true, status: "Offline" } },
    { new: true }
  );

  if (!deletedUser) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  await deleteCache(cacheKeys.getPrivateProfileKey(userId));
  if (deletedUser.username) {
    await deleteCache(cacheKeys.getPublicProfileKey(deletedUser.username));
  }

  logger.info(`User ${userId} deleted their account`);

  return res.status(200).json(new ApiResponse(200, null, "Account successfully scheduled for deletion"));
});

module.exports = {
  changePassword,
  deleteAccount
};