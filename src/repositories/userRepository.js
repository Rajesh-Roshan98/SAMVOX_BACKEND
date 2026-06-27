const User = require("../models/User");

const UserRepository = {
  createUser: async (userData) => {
    return await User.create(userData);
  },

  findById: async (userId) => {
    return await User.findById(userId).lean();
  },

  findByEmail: async (email) => {
    // We explicitly select the password here because the model excludes it by default
    return await User.findOne({ email }).select("+password").lean();
  },

  findByUsername: async (username) => {
    return await User.findOne({ username }).lean();
  },

  updateUser: async (userId, updateData) => {
    return await User.findByIdAndUpdate(userId, updateData, { new: true, lean: true });
  },

  searchUsers: async (searchTerm, limit = 20) => {
    return await User.find(
      { $text: { $search: searchTerm } },
      { score: { $meta: "textScore" } }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(limit)
    .lean();
  }
};

module.exports = UserRepository;