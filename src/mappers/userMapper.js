const UserMapper = {
  toUserResponse: (user) => {
    if (!user) return null;
    
    return {
      id: user._id.toString(),
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatar || null,
      status: user.status,
      lastSeen: user.lastSeen,
    };
  },
  
  // Used for lists (e.g., searching users)
  toUserListResponse: (users) => {
    return users.map(UserMapper.toUserResponse);
  }
};

module.exports = UserMapper;