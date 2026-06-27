/**
 * DTO for multi-user groups.
 */
const GroupDTO = {
  toCreateGroup: (body, currentUserId) => ({
    name: body.name,
    description: body.description,
    avatar: body.avatar,
    creator: currentUserId,
    // Use a Set to prevent adding the creator twice if they included themselves in the body
    members: [...new Set([currentUserId, ...(body.members || [])])],
    isPublic: body.isPublic || false,
  }),

  toUpdateGroup: (body) => {
    const data = {};
    
    if (body.name !== undefined) data.name = body.name;
    if (body.description !== undefined) data.description = body.description;
    if (body.avatar !== undefined) data.avatar = body.avatar;
    if (body.isPublic !== undefined) data.isPublic = body.isPublic;
    
    return data;
  },
  
  toManageMembers: (body) => ({
    userIds: body.userIds || [], // Array of users to add/remove
  })
};

module.exports = GroupDTO;