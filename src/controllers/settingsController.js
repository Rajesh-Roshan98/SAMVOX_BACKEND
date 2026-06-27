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
// Redis Helper Function (Brought over for standalone functionality)
// ==========================================
const cacheProfile = async (key, data) => {
  if (!isRedisAvailable()) return;

  try {
    await redisClient.setEx(key, CACHE_TTL, JSON.stringify(data));
  } catch (err) {
    logger.warn(`⚠️ Redis cache write failed: ${err.message}`);
  }
};

// ==========================================
// @route   PATCH /api/v1/settings/privacy
// @desc    Update privacy settings
// ==========================================
const updatePrivacySettings = asyncHandler(async (req, res) => {
  const { showEmail, showLastSeen } = req.body;

  if (
    (showEmail !== undefined && typeof showEmail !== "boolean") ||
    (showLastSeen !== undefined && typeof showLastSeen !== "boolean")
  ) {
    return res.status(400).json(new ApiResponse(400, null, "Privacy settings must be boolean values"));
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        ...(showEmail !== undefined && { "privacy.showEmail": showEmail }),
        ...(showLastSeen !== undefined && { "privacy.showLastSeen": showLastSeen })
      }
    },
    { new: true }
  ).select("-password -__v");

  if (!updatedUser) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  await cacheProfile(cacheKeys.getPrivateProfileKey(req.user._id), profileMapper.toProfileDTO(updatedUser));
  logger.info(`User ${req.user._id} updated privacy settings`);

  return res.status(200).json(new ApiResponse(200, updatedUser.privacy, "Privacy settings updated"));
});

// ==========================================
// @route   PATCH /api/v1/settings/notifications
// @desc    Update notification preferences
// ==========================================
const updateNotificationSettings = asyncHandler(async (req, res) => {
  const { emailNotifications, pushNotifications } = req.body;

  if (
    (emailNotifications !== undefined && typeof emailNotifications !== "boolean") ||
    (pushNotifications !== undefined && typeof pushNotifications !== "boolean")
  ) {
    return res.status(400).json(new ApiResponse(400, null, "Notification settings must be boolean values"));
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        ...(emailNotifications !== undefined && { "notifications.emailNotifications": emailNotifications }),
        ...(pushNotifications !== undefined && { "notifications.pushNotifications": pushNotifications })
      }
    },
    { new: true }
  ).select("-password -__v");

  if (!updatedUser) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  await cacheProfile(cacheKeys.getPrivateProfileKey(req.user._id), profileMapper.toProfileDTO(updatedUser));
  logger.info(`User ${req.user._id} updated notification settings`);

  return res.status(200).json(new ApiResponse(200, updatedUser.notifications, "Notification settings updated"));
});

module.exports = {
  updatePrivacySettings,
  updateNotificationSettings
};