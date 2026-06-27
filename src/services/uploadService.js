const UserRepository = require("../repositories/userRepository");
const CloudinaryService = require("./cloudinaryService");

const UploadService = {
  updateUserAvatar: async (userId, newAvatarUrl) => {
    // 1. Fetch current user to get their old avatar URL
    const user = await UserRepository.findById(userId);
    if (!user) throw { statusCode: 404, message: "User not found" };

    const oldAvatarUrl = user.avatar;

    // 2. Update the database with the new URL
    const updatedUser = await UserRepository.updateUser(userId, { avatar: newAvatarUrl });

    // 3. Clean up the old avatar from Cloudinary to save storage space!
    // We do this AFTER the DB updates so we don't accidentally delete an image if the DB fails.
    if (oldAvatarUrl && oldAvatarUrl !== newAvatarUrl) {
      // Fire and forget (don't make the user wait for deletion)
      CloudinaryService.deleteFile(oldAvatarUrl).catch(err => console.error(err));
    }

    return updatedUser.avatar;
  }
};

module.exports = UploadService;