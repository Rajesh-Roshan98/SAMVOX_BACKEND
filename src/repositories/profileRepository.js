const User = require("../models/User");
const mongoose = require("mongoose");

const ProfileRepository = {
  // ==========================================
  // Existing Aggregation (Perfectly Preserved)
  // ==========================================
  getCompleteProfile: async (userId) => {
    const objectId = new mongoose.Types.ObjectId(userId);
    
    const profileData = await User.aggregate([
      { $match: { _id: objectId } },
      {
        $lookup: {
          from: "settings", // Name of the MongoDB collection (lowercase, plural)
          localField: "_id",
          foreignField: "user",
          as: "settings"
        }
      },
      {
        $unwind: {
          path: "$settings",
          preserveNullAndEmptyArrays: true // Return the user even if settings are somehow missing
        }
      },
      { $project: { password: 0 } } // Strictly strip out the password
    ]);

    return profileData[0] || null;
  },

  // ==========================================
  // Controller Support Methods
  // ==========================================
  
  getProfileById: async (userId) => {
    return await User.findOne({ _id: userId, isDeleted: false })
      .select("-password -__v")
      .lean();
  },

  getProfileByUsername: async (username) => {
    // Keep _id so ProfileService can load privacy settings; ProfileMapper strips internal IDs from response
    return await User.findOne({ username: username.toLowerCase(), isDeleted: false })
      .select("name avatar bio username")
      .lean();
  },

  checkUsernameExists: async (username) => {
    // 🔥 P1 FIX: Added .toLowerCase() so "Rajesh" and "rajesh" are treated as the same user
    return await User.findOne({ username: username.toLowerCase(), isDeleted: false }).lean();
  },

  updateProfileById: async (userId, updateData) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $set: updateData },
      { new: true, runValidators: true }
    )
      .select("-password -__v")
      .lean(); 
  },

  // ==========================================
  // 🚀 Fixed Method (Database as Source of Truth)
  // ==========================================
  
  /**
   * Updates a profile and returns BOTH the old and new data.
   * Prioritizes accuracy over micro-optimizations by relying on the DB as the source of truth.
   */
  updateProfileWithOldData: async (userId, updateData) => {
    // 1. Get the old user explicitly
    const oldUser = await User.findOne({ _id: userId, isDeleted: false })
      .select("-password -__v")
      .lean();

    if (!oldUser) return null;

    // 2. Perform the update and ask Mongoose to return the NEW, fully processed document
    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $set: updateData },
      { new: true, runValidators: true } 
    )
      .select("-password -__v")
      .lean();

    // 3. Return both to the Service so it has everything it needs for caching
    return { oldUser, updatedUser };
  }
};

module.exports = ProfileRepository;