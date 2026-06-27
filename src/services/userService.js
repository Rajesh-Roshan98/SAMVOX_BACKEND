const UserRepository = require("../repositories/userRepository");
const UserMapper = require("../mappers/userMapper");

const UserService = {
  updateProfile: async (userId, updateData) => {
    // Updates basic fields like firstName, lastName, or status
    const updatedUser = await UserRepository.updateUser(userId, updateData);

    if (!updatedUser) {
      throw { statusCode: 404, message: "User not found" };
    }

    return UserMapper.toUserResponse(updatedUser);
  },

  searchUsers: async (searchTerm, currentUserId) => {
    const users = await UserRepository.searchUsers(searchTerm);

    // Filter out the current user so they don't see themselves in the search results
    const filteredUsers = users.filter(
      (user) => user._id.toString() !== currentUserId.toString(),
    );

    return UserMapper.toUserListResponse(filteredUsers);
  },
};

module.exports = UserService;
