const ProfileService = require("../services/profileService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// 🔥 NEW: Import your constants to remove magic numbers and strings
const {STATUS_CODES, API_MESSAGES} = require("../constants");
// ==========================================
// @route   GET /api/v1/profile/me
// @desc    Get current logged-in user's profile
// ==========================================
const getMyProfile = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.userId; // 🔥 FIX: Normalization fallback
  const profile = await ProfileService.getMyProfile(userId);
  
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, profile, API_MESSAGES.PROFILE_FETCHED)
  );
});

// ==========================================
// @route   PUT/PATCH /api/v1/profile/update
// @desc    Update basic profile details
// ==========================================
const updateProfile = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.userId; // 🔥 FIX: Normalization fallback
  // Note: req.body is already sanitized by Joi and your Input DTO
  const updatedProfile = await ProfileService.updateProfile(userId, req.body);
  
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedProfile, API_MESSAGES.PROFILE_UPDATED)
  );
});

// ==========================================
// @route   GET /api/v1/profile/:username
// @desc    Get another user's public profile
// ==========================================
const getUserProfile = asyncHandler(async (req, res) => {
  const { username } = req.params;
  const profile = await ProfileService.getUserProfile(username);
  
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, profile, API_MESSAGES.PUBLIC_PROFILE_FETCHED)
  );
});

// ==========================================
// @route   DELETE /api/v1/profile/avatar
// @desc    Delete Profile Picture (Reset to default)
// ==========================================
const deleteAvatar = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.userId; // 🔥 FIX: Normalization fallback
  const updatedProfile = await ProfileService.deleteAvatar(userId);
  
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedProfile, API_MESSAGES.AVATAR_DELETED)
  );
});

module.exports = {
  getMyProfile,
  updateProfile,
  getUserProfile,
  deleteAvatar
};