const express = require("express");
const router = express.Router();
const groupController = require("../controllers/groupController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); // The middleware that executes the validation
const groupValidation = require("../validations/groupValidation"); // Your Joi/Zod schemas

// Require authentication for all group routes
router.use(authMiddleware);

// ==========================================
// Core Group Operations
// ==========================================
// 🔥 NEW: Fetch all groups for the logged-in user
router.get( "/", groupController.getUserGroups );

router.post( "/", validate(groupValidation.createGroupSchema), groupController.createGroup );

router.get( "/:groupId", validate(groupValidation.getGroupByIdSchema), groupController.getGroupById );

router.put( "/:groupId", validate(groupValidation.updateGroupSchema), groupController.updateGroup );

router.patch( "/:groupId/settings", validate(groupValidation.updateGroupSettingsSchema), groupController.updateGroupSettings );

router.delete( "/:groupId", validate(groupValidation.getGroupByIdSchema), groupController.deleteGroup );

// ==========================================
// Data Retrieval & Search
// ==========================================
router.get( "/:groupId/stats", validate(groupValidation.getGroupByIdSchema), groupController.getGroupStats );

router.get( "/:groupId/members/search", validate(groupValidation.searchQuerySchema), groupController.searchMembers );

// 🔥 NEW: Search messages within a specific group
router.get( "/:groupId/messages/search", validate(groupValidation.searchQuerySchema), groupController.searchGroupMessages );

// ==========================================
// Member Management
// ==========================================
router.post( "/:groupId/members", validate(groupValidation.addMembersBodySchema), groupController.addMembers ); 

router.delete( "/:groupId/members/:userId", validate(groupValidation.groupAndUserParamSchema), groupController.removeMember );

router.post( "/:groupId/leave", validate(groupValidation.getGroupByIdSchema), groupController.leaveGroup );

// ==========================================
// Roles & Permissions
// ==========================================
router.put( "/:groupId/admins/:userId/promote", validate(groupValidation.groupAndUserParamSchema), groupController.promoteAdmin );

router.put( "/:groupId/admins/:userId/demote", validate(groupValidation.groupAndUserParamSchema), groupController.demoteAdmin );

router.put( "/:groupId/transfer-ownership", validate(groupValidation.transferOwnershipBodySchema), groupController.transferOwnership ); 

// ==========================================
// Invite System
// ==========================================
router.post( "/:groupId/invite", validate(groupValidation.getGroupByIdSchema), groupController.generateInviteLink );

router.delete( "/:groupId/invite", validate(groupValidation.getGroupByIdSchema), groupController.revokeInviteLink );

router.post( "/invite/:inviteCode", validate(groupValidation.inviteCodeParamSchema), groupController.joinViaInvite ); 

// ==========================================
// Private Group Join Requests
// ==========================================
// 🔥 UPDATED: Path perfectly matches your API list now (/request instead of /request-join)
router.post( "/:groupId/request", validate(groupValidation.getGroupByIdSchema), groupController.requestJoin );

router.put( "/:groupId/requests/:userId/approve", validate(groupValidation.groupAndUserParamSchema), groupController.approveRequest );

router.put( "/:groupId/requests/:userId/reject", validate(groupValidation.groupAndUserParamSchema), groupController.rejectRequest );

module.exports = router;