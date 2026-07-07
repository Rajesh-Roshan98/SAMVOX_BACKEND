const User = require("../models/User");

const UserRepository = {
  /**
   * Creates a new user document in the database.
   * @param {Object} userData - The data to create the user with.
   * @returns {Promise<Object>} The created user document.
   */
  createUser: async (userData) => {
    return await User.create(userData);
  },

  /**
   * Finds a user by their database ID.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Object|null>} The user document, or null if not found.
   */
  findById: async (userId) => {
    // 🔥 UPDATED: Replaced findById with findOne to filter out softly deleted "Ghost" users
    return await User.findOne({ _id: userId, isDeleted: false }).lean();
  },

  /**
   * Finds a user by email, specifically for authentication.
   * @param {String} email - The user's email address.
   * @returns {Promise<Object|null>} The user document INCLUDING the hashed password.
   */
  findByEmail: async (email) => {
    // 🔥 UPDATED: Ensures softly deleted users cannot log back into the system
    // We explicitly select the password here because the model excludes it by default
    return await User.findOne({ email, isDeleted: false }).select("+password").lean();
  },

  /**
   * Finds a user by their unique username.
   * @param {String} username - The user's handle.
   * @returns {Promise<Object|null>} The user document.
   */
  findByUsername: async (username) => {
    // 🔥 UPDATED: Ensures deleted users do not show up in direct profile lookups
    return await User.findOne({ username, isDeleted: false }).lean();
  },

  /**
   * Updates any field on a user document (e.g., avatar, coverImage, bio).
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {Object} updateData - An object containing the fields to update.
   * @returns {Promise<Object|null>} The newly updated user document.
   */
  updateUser: async (userId, updateData) => {
    // 🔥 UPDATED: Switched to findOneAndUpdate to ensure we only update active users
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false }, 
      updateData, 
      { new: true, lean: true }
    );
  },

  /**
   * Performs a full-text search across user fields (requires text index on the model).
   * @param {String} searchTerm - The query string to search for.
   * @param {Number} [limit=20] - Maximum number of results to return.
   * @returns {Promise<Array>} Array of matching user documents, sorted by relevance score.
   */
  searchUsers: async (searchTerm, limit = 20) => {
    // 🔥 UPDATED: Added isDeleted to the search filter so ghost users don't appear in search results
    return await User.find(
      { $text: { $search: searchTerm }, isDeleted: false },
      { score: { $meta: "textScore" } }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(limit)
    .lean();
  }
};

module.exports = UserRepository;