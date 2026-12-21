const UserService = require("../services/userService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { STATUS_CODES, API_MESSAGES } = require("../constants");

// ==========================================
// 🔥 1. Search & Discovery
// ==========================================

const searchUsers = asyncHandler(async (req, res) => {
  const { query, page, limit } = req.query;
  const currentUserId = req.user._id;

  const result = await UserService.searchUsers(query, currentUserId, page, limit);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.USER_SEARCH_SUCCESS)
  );
});

const getRecentContacts = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const userId = req.user._id;

  const contacts = await UserService.getRecentContacts(userId, page, limit);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, contacts, API_MESSAGES.RECENT_CONTACTS_FETCHED)
  );
});

const getContacts = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const userId = req.user._id;

  const result = await UserService.getContacts(userId, page, limit);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Saved contacts fetched successfully.")
  );
});

const addContact = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id;

  const result = await UserService.addContact(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result.contact, result.message)
  );
});

const removeContact = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id;

  const result = await UserService.removeContact(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const getSuggestedUsers = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const userId = req.user._id;

  const suggestions = await UserService.getSuggestedUsers(userId, page, limit);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, suggestions, API_MESSAGES.SUGGESTIONS_FETCHED)
  );
});

const getMutualGroups = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id; // From URL: /users/:id/mutual-groups
  const { page, limit } = req.query;

  const result = await UserService.getMutualGroups(currentUserId, targetUserId, page, limit);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.MUTUAL_GROUPS_FETCHED)
  );
});

// ==========================================
// 🔥 2. Profiles & Presence
// ==========================================

const getPublicProfile = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id; // From URL: /users/:id

  const profile = await UserService.getUserPublicProfile(targetUserId, currentUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, profile, API_MESSAGES.PUBLIC_PROFILE_FETCHED)
  );
});

const getUserPresence = asyncHandler(async (req, res) => {
  const targetUserId = req.params.id;

  const presence = await UserService.getUserPresence(targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, presence, API_MESSAGES.DEFAULT_SUCCESS)
  );
});

// Replaces the legacy updateStatus endpoint
const updatePresence = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const presenceData = req.body; // Validated by updatePresenceSchema

  const updatedPresence = await UserService.updatePresence(userId, presenceData);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedPresence, API_MESSAGES.PRESENCE_UPDATED)
  );
});

// ==========================================
// 🔥 3. Relationships & Safety
// ==========================================

// Replaces the legacy POST /block toggle with strict explicit actions
const blockUser = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id; // Validated by blockUserSchema

  const result = await UserService.blockUser(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const unblockUser = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id;

  const result = await UserService.unblockUser(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const muteUser = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id;

  const result = await UserService.muteUser(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const unmuteUser = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;
  const targetUserId = req.params.id;

  const result = await UserService.unmuteUser(currentUserId, targetUserId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const reportUser = asyncHandler(async (req, res) => {
  const reporterId = req.user._id;
  const reportedUserId = req.params.id;
  const { reason, details } = req.body;

  const result = await UserService.reportUser(reporterId, reportedUserId, reason, details);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const publishPublicKey = asyncHandler(async (req, res) => {
  const { publicKey, keyVersion } = req.body;
  const result = await UserService.publishPublicKey(req.user._id, publicKey, keyVersion);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Public key saved successfully.")
  );
});

const getPublicKey = asyncHandler(async (req, res) => {
  const result = await UserService.getPublicKey(req.params.id);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Public key retrieved successfully.")
  );
});

const saveKeyBackup = asyncHandler(async (req, res) => {
  const { salt, iv, ciphertext, version, backupType, slot } = req.body;
  const result = await UserService.saveKeyBackup(req.user._id, {
    salt,
    iv,
    ciphertext,
    version,
    backupType,
    slot,
  });

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Key backup saved successfully.")
  );
});

const getKeyBackup = asyncHandler(async (req, res) => {
  const slot = req.query.slot === "recovery" ? "recovery" : "primary";
  const result = await UserService.getKeyBackup(req.user._id, slot);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Key backup retrieved successfully.")
  );
});

module.exports = {
  searchUsers,
  getRecentContacts,
  getContacts,
  addContact,
  removeContact,
  getSuggestedUsers,
  getMutualGroups,
  getPublicProfile,
  getUserPresence,
  updatePresence,
  blockUser,
  unblockUser,
  muteUser,
  unmuteUser,
  reportUser,
  publishPublicKey,
  getPublicKey,
  saveKeyBackup,
  getKeyBackup,
};