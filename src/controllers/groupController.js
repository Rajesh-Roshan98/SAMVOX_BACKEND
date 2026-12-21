const GroupService = require("../services/groupService");
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const PaginationService = require("../services/paginationService");
// 🔥 NEW: Imported your centralized constants
const { STATUS_CODES, API_MESSAGES, APP_CONSTANTS } = require("../constants"); // Adjust path if needed

// ==========================================
// Core Group Operations
// ==========================================

const getUserGroups = asyncHandler(async (req, res) => {
  // Fetches all groups where the authenticated user is a member
  const groups = await GroupService.getUserGroups(req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, groups, API_MESSAGES.GROUP_LIST_FETCHED)
  );
});

const createGroup = asyncHandler(async (req, res) => {
  // 🔥 UPDATED: Controller is now perfectly skinny. Just passes raw body and user ID to the Service/DTO.
  const group = await GroupService.createGroup(req.body, req.user._id);
  return res.status(STATUS_CODES.CREATED).json(
    new ApiResponse(STATUS_CODES.CREATED, group, API_MESSAGES.GROUP_CREATED)
  );
});

const getGroupById = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  // 🔥 UPDATED: Added req.user._id so the Service Mapper knows if the user is an admin!
  const group = await GroupService.getGroupById(groupId, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, group, API_MESSAGES.GROUP_FETCHED)
  );
});

const updateGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const updatedGroup = await GroupService.updateGroup({
    groupId,
    updatedBy: req.user._id,
    ...req.body
  });
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_UPDATED)
  );
});

// ==========================================
// 🔥 NEW: Independent Settings Controller
// ==========================================
const updateGroupSettings = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const updatedGroup = await GroupService.updateGroupSettings({
    groupId,
    updatedBy: req.user._id,
    ...req.body
  });
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_SETTINGS_UPDATED)
  );
});

const deleteGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  await GroupService.deleteGroup(groupId, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, API_MESSAGES.GROUP_DELETED)
  );
});

// ==========================================
// Member Management
// ==========================================

const addMembers = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { userIds } = req.body; // Expects an array of user IDs
  const updatedGroup = await GroupService.addMembers(groupId, req.user._id, userIds);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_MEMBER_ADDED)
  );
});

const removeMember = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params; 
  const result = await GroupService.removeMember(groupId, req.user._id, userId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.GROUP_MEMBER_REMOVED)
  );
});

const leaveGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const result = await GroupService.leaveGroup({ groupId, userId: req.user._id });
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.GROUP_LEFT)
  );
});

// ==========================================
// Roles & Permissions
// ==========================================

const promoteAdmin = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params;
  const updatedGroup = await GroupService.promoteAdmin(groupId, req.user._id, userId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_ADMIN_PROMOTED)
  );
});

const demoteAdmin = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params;
  const updatedGroup = await GroupService.demoteAdmin(groupId, req.user._id, userId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_ADMIN_DEMOTED)
  );
});

const transferOwnership = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { newOwnerId } = req.body;
  const updatedGroup = await GroupService.transferOwnership(groupId, req.user._id, newOwnerId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_OWNERSHIP_TRANSFERRED)
  );
});

// ==========================================
// Invite System
// ==========================================

const generateInviteLink = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const inviteData = await GroupService.generateInviteLink(groupId, req.user._id, req.body || {});
  const message = inviteData.isReset
    ? API_MESSAGES.GROUP_INVITE_LINK_RESET
    : API_MESSAGES.GROUP_INVITE_LINK_GENERATED;
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, inviteData, message)
  );
});

const getInvitePreview = asyncHandler(async (req, res) => {
  const { inviteCode } = req.params;
  const preview = await GroupService.getInvitePreview(inviteCode, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, preview, "Group invite preview retrieved.")
  );
});

const revokeInviteLink = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const result = await GroupService.revokeInviteLink(groupId, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.GROUP_INVITE_LINK_REVOKED)
  );
});

const joinViaInvite = asyncHandler(async (req, res) => {
  const { inviteCode } = req.params;
  const result = await GroupService.joinViaInvite(inviteCode, req.user._id);
  const message = result?.pendingApproval
    ? API_MESSAGES.GROUP_INVITE_PENDING_APPROVAL
    : API_MESSAGES.GROUP_JOINED_VIA_LINK;
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, message)
  );
});

// ==========================================
// Private Group Join Requests
// ==========================================

const requestJoin = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  await GroupService.requestJoin({ groupId, userId: req.user._id });
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, API_MESSAGES.GROUP_JOIN_REQUEST_SENT)
  );
});

const approveRequest = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params;
  const updatedGroup = await GroupService.approveRequest(groupId, req.user._id, userId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedGroup, API_MESSAGES.GROUP_JOIN_REQUEST_APPROVED)
  );
});

const rejectRequest = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params;
  await GroupService.rejectRequest(groupId, req.user._id, userId);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, API_MESSAGES.GROUP_JOIN_REQUEST_REJECTED)
  );
});

// ==========================================
// Data Retrieval & Search
// ==========================================

const searchMembers = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { q, page, limit } = req.query; // Used for queries like ?q=john
  const members = await GroupService.searchMembers(
    groupId,
    q || "",
    page,
    limit,
    req.user._id
  );
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, members, API_MESSAGES.SEARCH_SUCCESS)
  );
});

const searchGroupMessages = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { q, page, limit } = req.query;

  const parsedPage = parseInt(page, 10) || APP_CONSTANTS.DEFAULT_PAGE;
  const parsedLimit = parseInt(limit, 10) || APP_CONSTANTS.DEFAULT_LIMIT;

  // 🔥 FIX: Destructure data and totalItems directly from the Service
  const { data, totalItems } = await GroupService.searchGroupMessages(
    groupId, 
    q || "", 
    req.user._id, 
    parsedPage, 
    parsedLimit
  );

  // 🔥 FIX: Pass the real DB count to PaginationService
  const formattedResponse = PaginationService.formatPaginatedResponse(
    data,
    totalItems,
    parsedPage,
    parsedLimit
  );

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, formattedResponse, API_MESSAGES.SEARCH_SUCCESS)
  );
});

const getGroupStats = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const stats = await GroupService.getGroupStats(groupId, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, stats, API_MESSAGES.SUCCESS)
  );
});

const getGroupKeys = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const result = await GroupService.getGroupKeys(groupId, req.user._id);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Group keys retrieved successfully.")
  );
});

const saveGroupKeys = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { keyVersion, keys } = req.body;
  const result = await GroupService.saveGroupKeys(groupId, req.user._id, { keyVersion, keys });
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, "Group keys saved successfully.")
  );
});

// ==========================================
// Export
// ==========================================
module.exports = {
  getUserGroups,
  createGroup,
  getGroupById,
  updateGroup,
  updateGroupSettings, // 🔥 NEW: Exported the newly created controller
  deleteGroup,
  addMembers,
  removeMember,
  leaveGroup,
  promoteAdmin,
  demoteAdmin,
  transferOwnership,
  generateInviteLink,
  revokeInviteLink,
  getInvitePreview,
  joinViaInvite,
  requestJoin,
  approveRequest,
  rejectRequest,
  searchMembers,
  searchGroupMessages,
  getGroupStats,
  getGroupKeys,
  saveGroupKeys
};