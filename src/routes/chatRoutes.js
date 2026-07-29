const express = require("express");
const router = express.Router();

// 🔥 Import the finalized Chat Controller
const ChatController = require("../controllers/chatController");

// 🔥 Import your standard Authentication & Validation Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); 
const chatValidation = require("../validations/chatValidation"); 

// 🔥 NEW: Import the specific chat limiter
const { chatLimiter } = require("../middleware/rateLimitMiddleware");

// ==========================================
// 🔥 GLOBAL MIDDLEWARE
// ==========================================
// All chat routes require the user to be strictly authenticated
router.use(authMiddleware);

// ==========================================
// 🔥 CHAT ROUTES
// ==========================================

// 1. Search Chats 
// ⚠️ ARCHITECTURE NOTE: This MUST be placed above `/:chatId` so Express 
// doesn't mistake the string "search" for a dynamic MongoDB ObjectId.
router.get( "/search", validate(chatValidation.chatListQuerySchema, "query"), ChatController.searchChats );

// 2. Base Routes
router.get("/", ChatController.getUserChats);            

// 🔥 Protected POST route
router.post( "/direct", chatLimiter, validate(chatValidation.createDirectChatSchema), ChatController.createDirectChat );        

// 3. Specific Chat Routes
router.get( "/:chatId", validate(chatValidation.chatIdParamSchema, "params"), ChatController.getChatById );       

// 🔥 Protected DELETE route
router.delete( "/:chatId", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.deleteChat );    

// ==========================================
// 4. 🔥 Chat Settings & Flags (Explicit Do/Undo Actions)
// ==========================================
router.patch( "/:chatId/pin", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.pinChat );
router.patch( "/:chatId/unpin", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.unpinChat );
router.patch( "/:chatId/mute", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.muteChat );
router.patch( "/:chatId/unmute", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.unmuteChat );
router.patch( "/:chatId/archive", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.archiveChat );
router.patch( "/:chatId/unarchive", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.unarchiveChat );
router.patch( "/:chatId/restore", chatLimiter, validate(chatValidation.chatIdParamSchema, "params"), ChatController.restoreChat );


module.exports = router;