const MessageService = require("../services/messageService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const PaginationService = require("../services/paginationService");
// 🔥 UPGRADED: Added API_MESSAGES to the import
const { STATUS_CODES, API_MESSAGES, APP_CONSTANTS } = require("../constants");

// ==========================================
// 🔥 Phase 1: Core Messaging & Pagination
// ==========================================

const sendMessage = asyncHandler(async (req, res) => {
  // 1. Construct the message data (safely injecting the sender from the JWT token)
  const messageData = {
    ...req.body,
    // Handle both possible JWT structures (_id or userId)
    sender: req.user._id || req.user.userId, 
  };

  // 2. Pass to Service Layer
  const message = await MessageService.sendMessage(messageData);

  // 3. Return Standardized Response
  return res
    .status(STATUS_CODES.CREATED)
    .json(new ApiResponse(STATUS_CODES.CREATED, message, API_MESSAGES.SENT));
});

const getMessages = asyncHandler(async (req, res) => {
  const { targetId } = req.params;
  const page = parseInt(req.query.page, 10) || APP_CONSTANTS.DEFAULT_PAGE;
  const limit = parseInt(req.query.limit, 10) || APP_CONSTANTS.DEFAULT_LIMIT;

  const result = await MessageService.getMessages(targetId, page, limit, req.user);
  const messages = Array.isArray(result) ? result : (result?.data || []);
  const totalItems = Array.isArray(result)
    ? result.length
    : (result?.totalItems ?? messages.length);

  const formattedResponse = PaginationService.formatPaginatedResponse(
    messages,
    totalItems,
    page,
    limit
  );

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, formattedResponse, API_MESSAGES.FETCHED));
});

// 🔥 NEW: Added to meet teacher's requirement
const getMessageById = asyncHandler(async (req, res) => {
  const { messageId } = req.params;

  const message = await MessageService.getMessageById(messageId, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, message, API_MESSAGES.FETCHED_SINGLE));
});

// ==========================================
// 🔥 Phase 1: Editing & Soft Deletes
// ==========================================

const editMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { content } = req.body;

  // Pass req.user so the Service can verify ownership via AccessControl
  const updatedMessage = await MessageService.editMessage(messageId, content, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, API_MESSAGES.EDITED));
});

const softDeleteMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { deletedForEveryone } = req.body; // Expecting boolean

  const deletedMessage = await MessageService.softDeleteMessage(messageId, deletedForEveryone, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, deletedMessage, API_MESSAGES.MESSAGE_DELETED));
});

// ==========================================
// 🔥 Phase 2: Reactions, Pinning, & Star/Seen
// ==========================================

const reactToMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { emoji } = req.body;

  const updatedMessage = await MessageService.reactToMessage(messageId, emoji, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, API_MESSAGES.REACTION_ADDED));
});

// 🔥 NEW: Added to meet teacher's requirement
const removeReaction = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { emoji } = req.body;

  const updatedMessage = await MessageService.removeReaction(messageId, emoji, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, API_MESSAGES.REACTION_REMOVED));
});

const pinMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { pinned } = req.body; // Expecting boolean

  const updatedMessage = await MessageService.pinMessage(messageId, pinned, req.user);

  // 🔥 Dynamically use the correct constant based on true/false
  const responseMsg = pinned ? API_MESSAGES.PINNED : API_MESSAGES.UNPINNED;

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, responseMsg));
});

// 🔥 NEW: Added to meet teacher's requirement
const starMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { starred } = req.body; // Expecting boolean

  const updatedMessage = await MessageService.starMessage(messageId, starred, req.user);

  // 🔥 Dynamically use the correct constant based on true/false
  const responseMsg = starred ? API_MESSAGES.STARRED : API_MESSAGES.UNSTARRED;

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, responseMsg));
});

// 🔥 NEW: Added to meet teacher's requirement
const markSeen = asyncHandler(async (req, res) => {
  const { messageId } = req.params;

  const updatedMessage = await MessageService.markSeen(messageId, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedMessage, API_MESSAGES.MARKED_SEEN));
});

// ==========================================
// 🔥 Phase 2 & 3: Advanced Search & Admin Tools
// ==========================================

const searchMessages = asyncHandler(async (req, res) => {
  const { query, targetId, targetModel, page, limit } = req.query;

  const parsedPage = parseInt(page, 10) || APP_CONSTANTS.DEFAULT_PAGE;
  const parsedLimit = parseInt(limit, 10) || APP_CONSTANTS.DEFAULT_LIMIT;

  const result = await MessageService.searchMessages(
    query,
    targetId,
    targetModel,
    req.user,
    parsedPage,
    parsedLimit
  );
  const messages = Array.isArray(result) ? result : (result?.data || []);
  const totalItems = Array.isArray(result)
    ? result.length
    : (result?.totalItems ?? messages.length);

  const formattedResponse = PaginationService.formatPaginatedResponse(
    messages,
    totalItems,
    parsedPage,
    parsedLimit
  );

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, formattedResponse, API_MESSAGES.SEARCH_SUCCESS));
});

/**
 * Used for true Database deletion (Phase 3 System Admin Cleanup)
 * This calls the original `deleteMessage` logic you wrote.
 */
const hardDeleteMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;

  // This triggers the permanent deletion logic inside the Service
  await MessageService.deleteMessage(messageId, req.user);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, null, API_MESSAGES.HARD_DELETED));
});

// 🔥 Exporting matching your preferred style and mapping to the exact names your teacher requested!
module.exports = {
  sendMessage,
  getMessages,
  getMessageById,             // New
  editMessage,
  deleteMessage: softDeleteMessage, // Mapped to existing logic for teacher's list
  softDeleteMessage,
  addReaction: reactToMessage,      // Mapped to existing logic for teacher's list
  reactToMessage,
  removeReaction,             // New
  markSeen,                   // New
  pinMessage,
  starMessage,                // New
  searchMessages,
  hardDeleteMessage
};