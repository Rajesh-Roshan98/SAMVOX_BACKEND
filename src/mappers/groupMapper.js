const UserMapper = require("./userMapper");
const MessageMapper = require("./messageMapper");

const GroupMapper = {
  toInboxResponse: (group) => {
    if (!group) return null;

    return {
      id: group._id.toString(),
      isGroupChat: true,
      name: group.name,
      avatar: group.avatar || null,
      
      membersCount: group.members ? group.members.length : 0,
      lastMessage: MessageMapper.toPreviewResponse(group.lastMessage),
      updatedAt: group.updatedAt,
    };
  },

  toGroupDetailResponse: (group) => {
    if (!group) return null;

    return {
      id: group._id.toString(),
      name: group.name,
      description: group.description,
      avatar: group.avatar || null,
      isPublic: group.isPublic,
      
      creatorId: group.creator.toString(),
      admins: group.admins ? group.admins.map(id => id.toString()) : [],
      
      // If members are populated, map them. Otherwise, return the IDs.
      members: group.members.map(member => 
        member._id ? UserMapper.toUserResponse(member) : member.toString()
      ),
      
      createdAt: group.createdAt,
    };
  }
};

module.exports = GroupMapper;