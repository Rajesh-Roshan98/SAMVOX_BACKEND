const express = require("express");
const router = express.Router();
const groupController = require("../controllers/groupController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); // The middleware that executes the validation
const groupValidation = require("../validations/groupValidation"); // Your Joi/Zod schemas
const { groupLimiter } = require("../middleware/rateLimitMiddleware");

// Require authentication for all group routes
router.use(authMiddleware);

// ==========================================
// Core Group Operations
// ==========================================
// 🔥 NEW: Fetch all groups for the logged-in user
router.get( "/", groupController.getUserGroups );
router.get( "/:groupId", validate(groupValidation.getGroupByIdSchema, "params"), groupController.getGroupById );

// 🔥 APPLIED: Mutations (Create, Update, Delete)
router.post( "/", groupLimiter, validate(groupValidation.createGroupSchema), groupController.createGroup );
router.put( "/:groupId", groupLimiter, validate(groupValidation.updateGroupSchema), groupController.updateGroup );
router.patch( "/:groupId/settings", groupLimiter, validate(groupValidation.updateGroupSettingsSchema), groupController.updateGroupSettings );
router.delete( "/:groupId", groupLimiter, validate(groupValidation.getGroupByIdSchema, "params"), groupController.deleteGroup );

// ==========================================
// Data Retrieval & Search
// ==========================================
router.get( "/:groupId/stats", validate(groupValidation.getGroupByIdSchema, "params"), groupController.getGroupStats );
router.get( "/:groupId/members/search", validate(groupValidation.searchQuerySchema, "query"), groupController.searchMembers );
router.get( "/:groupId/messages/search", validate(groupValidation.searchQuerySchema, "query"), groupController.searchGroupMessages );

// ==========================================
// Member Management
// ==========================================
// 🔥 APPLIED: Member Mutations
router.post( "/:groupId/members", groupLimiter, validate(groupValidation.addMembersBodySchema), groupController.addMembers ); 
router.delete( "/:groupId/members/:userId", groupLimiter, validate(groupValidation.groupAndUserParamSchema, "params"), groupController.removeMember );
router.post( "/:groupId/leave", groupLimiter, validate(groupValidation.getGroupByIdSchema, "params"), groupController.leaveGroup );

// ==========================================
// Roles & Permissions
// ==========================================
// 🔥 APPLIED: Role Mutations
router.put( "/:groupId/admins/:userId/promote", groupLimiter, validate(groupValidation.groupAndUserParamSchema, "params"), groupController.promoteAdmin );
router.put( "/:groupId/admins/:userId/demote", groupLimiter, validate(groupValidation.groupAndUserParamSchema, "params"), groupController.demoteAdmin );
router.put( "/:groupId/transfer-ownership", groupLimiter, validate(groupValidation.transferOwnershipBodySchema), groupController.transferOwnership ); 

// ==========================================
// Invite System
// ==========================================
// 🔥 APPLIED: Invite System Mutations
router.post( "/:groupId/invite", groupLimiter, validate(groupValidation.getGroupByIdSchema, "params"), groupController.generateInviteLink );
router.delete( "/:groupId/invite", groupLimiter, validate(groupValidation.getGroupByIdSchema, "params"), groupController.revokeInviteLink );
router.post( "/invite/:inviteCode", groupLimiter, validate(groupValidation.inviteCodeParamSchema, "params"), groupController.joinViaInvite ); 

// ==========================================
// Private Group Join Requests
// ==========================================
// 🔥 APPLIED: Join Request Mutations
// 🔥 UPDATED: Path perfectly matches your API list now (/request instead of /request-join)
router.post( "/:groupId/request", groupLimiter, validate(groupValidation.getGroupByIdSchema, "params"), groupController.requestJoin );
router.put( "/:groupId/requests/:userId/approve", groupLimiter, validate(groupValidation.groupAndUserParamSchema, "params"), groupController.approveRequest );
router.put( "/:groupId/requests/:userId/reject", groupLimiter, validate(groupValidation.groupAndUserParamSchema, "params"), groupController.rejectRequest );

module.exports = router;