const ChatService = require("../services/chatService");

// 🔥 Enterprise utility imports for standardizing responses and catching errors without try/catch blocks
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const { STATUS_CODES, API_MESSAGES } = require("../constants");

// ==========================================
// 🔥 CHAT RETRIEVAL
// ==========================================

// 🔥 RENAMED: Perfectly matches teacher's "getUserChats" requirement
const getUserChats = asyncHandler(async (req, res) => {
  // Uses optional chaining fallback depending on how your authMiddleware attaches the user
  const currentUserId = req.user._id || req.user.id; 
  
  const chats = await ChatService.getUserChats(currentUserId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, chats, API_MESSAGES.CHAT_LIST_FETCHED));
});

const getChatById = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const chat = await ChatService.getChatById(chatId, currentUserId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, chat, API_MESSAGES.CHAT_FETCHED));
});

const searchChats = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  // 🔥 Extract 'query' to match Joi schema (with fallback to 'q')
  const searchQuery = req.query.query || req.query.q || "";
  
  const chats = await ChatService.searchChats(currentUserId, searchQuery);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, chats, API_MESSAGES.SEARCH_SUCCESS));
});

// ==========================================
// 🔥 CHAT CREATION
// ==========================================

const createDirectChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { targetUserId } = req.body;
  
  const newChat = await ChatService.createDirectChat(currentUserId, targetUserId);
  
  return res
    .status(STATUS_CODES.CREATED)
    .json(new ApiResponse(STATUS_CODES.CREATED, newChat, API_MESSAGES.CHAT_CREATED));
});

// ==========================================
// 🔥 CHAT SETTINGS & FLAGS (Explicit Un-Do Actions)
// ==========================================

const pinChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.pinChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_PINNED));
});

const unpinChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.unpinChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_UNPINNED));
});

const muteChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.muteChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_MUTED));
});

const unmuteChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.unmuteChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_UNMUTED));
});

const archiveChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.archiveChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_ARCHIVED));
});

const unarchiveChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.unarchiveChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_UNARCHIVED));
});

// ==========================================
// 🔥 CHAT DELETION & RESTORE
// ==========================================

const deleteChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  // Calls the specific soft-delete method we built in the service
  const response = await ChatService.deleteChatForUser(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, null, response.message));
});

const restoreChat = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id || req.user.id;
  const { chatId } = req.params;
  
  const updatedChat = await ChatService.restoreChat(currentUserId, chatId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedChat, API_MESSAGES.CHAT_RESTORED));
});

// ==========================================
// Export
// ==========================================
module.exports = {
  getUserChats,
  getChatById,
  searchChats,
  createDirectChat,
  pinChat,
  unpinChat,
  muteChat,
  unmuteChat,
  archiveChat,
  unarchiveChat,
  deleteChat,
  restoreChat
};