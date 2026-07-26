// 🔥 NEW: Imported ROLES to properly assign default roles on creation
const { ROLES } = require("../constants"); 

/**
 * DTO for multi-user groups.
 */
const GroupDTO = {
  toCreateGroup: (body, currentUserId) => {
    // Use a Set to prevent adding the creator twice if they included themselves in the body
    const uniqueUserIds = [...new Set([currentUserId.toString(), ...(body.members || [])])];
    
    return {
      name: body.name,
      description: body.description,
      avatar: body.avatar,
      creator: currentUserId,
      
      // 🔥 FIX: Make the creator an admin from day one
      admins: [currentUserId], 
      
      // 🔥 FIX: Map the flat IDs into the exact Object structure the Schema expects
      members: uniqueUserIds.map(id => ({
        user: id,
        role: id === currentUserId.toString() ? ROLES.GROUP.CREATOR : ROLES.GROUP.MEMBER
      })),
      
      isPublic: body.isPublic || false,
      
      // ==========================================
      // 🔥 NEW: Group Settings (Teacher's Strategy)
      // ==========================================
      allowMemberAdd: body.allowMemberAdd,
      allowMemberInvite: body.allowMemberInvite,
      allowMemberEditInfo: body.allowMemberEditInfo,
      allowMemberSendMessages: body.allowMemberSendMessages,
    };
  },

  // 🔥 UPDATED: Only maps standard metadata
  toUpdateGroup: (body) => {
    const data = {};
    
    if (body.name !== undefined) data.name = body.name;
    if (body.description !== undefined) data.description = body.description;
    if (body.avatar !== undefined) data.avatar = body.avatar;
    if (body.isPublic !== undefined) data.isPublic = body.isPublic;
    
    return data;
  },

  // ==========================================
  // 🔥 NEW: Dedicated Settings DTO mapping
  // ==========================================
  toUpdateGroupSettings: (body) => {
    const data = {};
    
    if (body.allowMemberAdd !== undefined) data.allowMemberAdd = body.allowMemberAdd;
    if (body.allowMemberInvite !== undefined) data.allowMemberInvite = body.allowMemberInvite;
    if (body.allowMemberEditInfo !== undefined) data.allowMemberEditInfo = body.allowMemberEditInfo;
    if (body.allowMemberSendMessages !== undefined) data.allowMemberSendMessages = body.allowMemberSendMessages;
    
    return data;
  },
  
  toManageMembers: (body) => ({
    userIds: body.userIds || [], // Array of users to add/remove
  }),

  // ==========================================
  // 🔥 NEW: Role Management DTO
  // ==========================================
  toUpdateRole: (body) => ({
    userId: body.userId,
    role: body.role, // "member" or "admin"
  })
};

module.exports = GroupDTO;