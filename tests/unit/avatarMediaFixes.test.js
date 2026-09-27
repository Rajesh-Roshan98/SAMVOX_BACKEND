const ProfileService = require("../../src/services/profileService");
const UploadService = require("../../src/services/uploadService");
const ProfileRepository = require("../../src/repositories/profileRepository");
const GroupRepository = require("../../src/repositories/groupRepository");
const CacheService = require("../../src/services/cacheService");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS, STATUS_CODES } = require("../../src/constants");
const ApiError = require("../../src/utils/ApiError");

jest.mock("../../src/repositories/profileRepository");
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/services/cacheService");
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn(),
  },
}));

describe("Phase 3: Avatar & Group Media Bug Fixes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. ProfileService.deleteAvatar()", () => {
    const mockUserId = "507f1f77bcf86cd799439011";

    it("should pass the exact stored avatarPublicId with folder prefix into mediaQueue without stripping", async () => {
      const storedAvatarPublicId = "chat_avatars/user-12345-avatar";
      const storedAvatarUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/user-12345-avatar.jpg";

      ProfileRepository.getProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "testuser",
        avatar: storedAvatarUrl,
        avatarPublicId: storedAvatarPublicId,
      });

      ProfileRepository.updateProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "testuser",
        avatar: "",
        avatarPublicId: "",
      });

      CacheService.refreshProfileCache.mockResolvedValueOnce(true);

      const result = await ProfileService.deleteAvatar(mockUserId);

      // Verify folder prefix was NOT stripped (i.e. not reduced to 'user-12345-avatar')
      expect(mediaQueue.add).toHaveBeenCalledTimes(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_avatars/user-12345-avatar",
        resourceType: "image",
      });

      // Verify both avatar and avatarPublicId were reset in the database
      expect(ProfileRepository.updateProfileById).toHaveBeenCalledWith(mockUserId, {
        avatar: "",
        avatarPublicId: "",
      });

      // Verify cache refresh and return value
      expect(CacheService.refreshProfileCache).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.avatar).toBe("");
    });

    it("should handle nested folder prefixes without stripping any folder components", async () => {
      const nestedPublicId = "samvox/production/users/avatars/avatar-999";

      ProfileRepository.getProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "nesteduser",
        avatar: `https://res.cloudinary.com/cloud/image/upload/${nestedPublicId}.png`,
        avatarPublicId: nestedPublicId,
      });

      ProfileRepository.updateProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "nesteduser",
        avatar: "",
        avatarPublicId: "",
      });

      await ProfileService.deleteAvatar(mockUserId);

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "samvox/production/users/avatars/avatar-999",
        resourceType: "image",
      });
    });

    it("should safely handle legacy user without avatarPublicId without guessing IDs from URL", async () => {
      // Legacy user: avatar has URL, but avatarPublicId is empty
      ProfileRepository.getProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "legacyuser",
        avatar: "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/old-style.jpg",
        avatarPublicId: "",
      });

      ProfileRepository.updateProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        username: "legacyuser",
        avatar: "",
        avatarPublicId: "",
      });

      const result = await ProfileService.deleteAvatar(mockUserId);

      // Must NOT guess identifier or split URL
      expect(mediaQueue.add).not.toHaveBeenCalled();

      // Database should still be updated
      expect(ProfileRepository.updateProfileById).toHaveBeenCalledWith(mockUserId, {
        avatar: "",
        avatarPublicId: "",
      });
      expect(result.avatar).toBe("");
    });

    it("should throw ApiError 404 if user is not found", async () => {
      ProfileRepository.getProfileById.mockResolvedValueOnce(null);

      await expect(ProfileService.deleteAvatar(mockUserId)).rejects.toThrow(ApiError);
      expect(mediaQueue.add).not.toHaveBeenCalled();
    });

    it("should handle mediaQueue.add rejection gracefully without throwing or crashing", async () => {
      mediaQueue.add.mockReturnValueOnce(Promise.reject(new Error("Cloudinary timeout")));

      ProfileRepository.getProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        avatar: "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/test.jpg",
        avatarPublicId: "chat_avatars/test",
      });

      ProfileRepository.updateProfileById.mockResolvedValueOnce({
        _id: mockUserId,
        avatar: "",
        avatarPublicId: "",
      });

      const result = await ProfileService.deleteAvatar(mockUserId);
      expect(result).toBeDefined();
      expect(ProfileRepository.updateProfileById).toHaveBeenCalled();
    });
  });

  describe("2. UploadService.uploadGroupIcon()", () => {
    const mockGroupId = "607f1f77bcf86cd799439022";
    const mockUserId = "507f1f77bcf86cd799439011";

    it("should persist both avatar and avatarPublicId from multer file metadata", async () => {
      const mockFile = {
        path: "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/group-123.jpg",
        filename: "group_avatars/group-123", // Cloudinary storage provides full publicId in filename
      };

      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId],
        avatar: "",
        avatarPublicId: "",
      });

      GroupRepository.updateGroup.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        avatar: mockFile.path,
        avatarPublicId: mockFile.filename,
      });

      const response = await UploadService.uploadGroupIcon(mockGroupId, mockUserId, mockFile);

      // Verify both fields were persisted in repository
      expect(GroupRepository.updateGroup).toHaveBeenCalledWith(mockGroupId, {
        avatar: "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/group-123.jpg",
        avatarPublicId: "group_avatars/group-123",
      });

      // Verify frontend contract remains { url: ... }
      expect(response).toEqual({
        url: "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/group-123.jpg",
      });

      // No old avatar, so no deletion should be queued
      expect(mediaQueue.add).not.toHaveBeenCalled();
    });

    it("should support avatarPublicId fallback from request body", async () => {
      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId],
        avatar: "",
        avatarPublicId: "",
      });

      GroupRepository.updateGroup.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        avatar: "https://res.cloudinary.com/custom/group-icon.png",
        avatarPublicId: "group_avatars/custom-icon",
      });

      const response = await UploadService.uploadGroupIcon(
        mockGroupId,
        mockUserId,
        null,
        {
          iconUrl: "https://res.cloudinary.com/custom/group-icon.png",
          avatarPublicId: "group_avatars/custom-icon",
        }
      );

      expect(GroupRepository.updateGroup).toHaveBeenCalledWith(mockGroupId, {
        avatar: "https://res.cloudinary.com/custom/group-icon.png",
        avatarPublicId: "group_avatars/custom-icon",
      });
      expect(response.url).toBe("https://res.cloudinary.com/custom/group-icon.png");
    });

    it("should queue deletion of previous group avatar using old avatarPublicId on replacement", async () => {
      const oldAvatarPublicId = "group_avatars/old-icon-100";
      const oldAvatarUrl = "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/old-icon-100.jpg";

      const newFile = {
        path: "https://res.cloudinary.com/cloud/image/upload/v2/group_avatars/new-icon-200.jpg",
        filename: "group_avatars/new-icon-200",
      };

      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId],
        avatar: oldAvatarUrl,
        avatarPublicId: oldAvatarPublicId,
      });

      GroupRepository.updateGroup.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        avatar: newFile.path,
        avatarPublicId: newFile.filename,
      });

      const response = await UploadService.uploadGroupIcon(mockGroupId, mockUserId, newFile);

      // Verify new avatar and avatarPublicId persisted
      expect(GroupRepository.updateGroup).toHaveBeenCalledWith(mockGroupId, {
        avatar: newFile.path,
        avatarPublicId: newFile.filename,
      });

      // Verify old avatar deletion queued using exact publicId
      expect(mediaQueue.add).toHaveBeenCalledTimes(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "group_avatars/old-icon-100",
        resourceType: "image",
      });

      expect(response).toEqual({ url: newFile.path });
    });

    it("should fallback to legacy DELETE_GROUP_AVATAR if old group avatar had no avatarPublicId", async () => {
      const oldAvatarUrl = "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/legacy-icon.jpg";

      const newFile = {
        path: "https://res.cloudinary.com/cloud/image/upload/v2/group_avatars/new-icon.jpg",
        filename: "group_avatars/new-icon",
      };

      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId],
        avatar: oldAvatarUrl,
        avatarPublicId: "", // Legacy group without avatarPublicId
      });

      GroupRepository.updateGroup.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        avatar: newFile.path,
        avatarPublicId: newFile.filename,
      });

      await UploadService.uploadGroupIcon(mockGroupId, mockUserId, newFile);

      // Verify fallback to legacy job with old URL for safe CloudinaryService.deleteFile handling
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_GROUP_AVATAR, {
        publicId: oldAvatarUrl,
        resourceType: "image",
      });
    });

    it("should reject non-admin users with ApiError 403", async () => {
      const nonAdminId = "607f1f77bcf86cd799439099";

      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId], // nonAdminId is NOT in admins
        avatar: "",
      });

      await expect(
        UploadService.uploadGroupIcon(mockGroupId, nonAdminId, { path: "some-url" })
      ).rejects.toThrow(ApiError);

      expect(GroupRepository.updateGroup).not.toHaveBeenCalled();
      expect(mediaQueue.add).not.toHaveBeenCalled();
    });

    it("should handle mediaQueue.add rejection gracefully during group avatar replacement", async () => {
      mediaQueue.add.mockReturnValueOnce(Promise.reject(new Error("Cloudinary API failure")));

      const oldAvatarPublicId = "group_avatars/old-icon";
      const oldAvatarUrl = "https://res.cloudinary.com/cloud/image/upload/v1/group_avatars/old-icon.jpg";

      GroupRepository.findById.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        admins: [mockUserId],
        avatar: oldAvatarUrl,
        avatarPublicId: oldAvatarPublicId,
      });

      const newFile = {
        path: "https://res.cloudinary.com/cloud/image/upload/v2/group_avatars/new-icon.jpg",
        filename: "group_avatars/new-icon",
      };

      GroupRepository.updateGroup.mockResolvedValueOnce({
        _id: mockGroupId,
        name: "Dev Team",
        avatar: newFile.path,
        avatarPublicId: newFile.filename,
      });

      const result = await UploadService.uploadGroupIcon(mockGroupId, mockUserId, newFile);

      expect(result.url).toBe(newFile.path);
      expect(GroupRepository.updateGroup).toHaveBeenCalled();
      expect(mediaQueue.add).toHaveBeenCalled();
    });
  });
});
