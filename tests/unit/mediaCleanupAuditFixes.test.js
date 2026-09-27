const UploadService = require("../../src/services/uploadService");
const UserRepository = require("../../src/repositories/userRepository");
const MessageRepository = require("../../src/repositories/messageRepository");
const CacheService = require("../../src/services/cacheService");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS, EVENT_CONSTANTS } = require("../../src/constants");
const { processDisappearingMessages } = require("../../src/jobs/cleanupJob");
const registerUserEvents = require("../../src/events/userEvents");
const EventEmitter = require("events");

jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/services/cacheService");
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn(),
  },
}));

describe("Media Cleanup Audit Fixes Suite", () => {
  const mockUserId = "507f1f77bcf86cd799439011";

  beforeEach(() => {
    jest.clearAllMocks();
    CacheService.refreshProfileCache.mockResolvedValue(true);
  });

  describe("Issue 1: User Avatar & Cover Replacement with Stored Public ID", () => {
    describe("Avatar Upload & Replacement", () => {
      it("should persist avatar and avatarPublicId when uploading avatar with file object", async () => {
        const mockFile = {
          path: "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/user-avatar-123.jpg",
          filename: "chat_avatars/user-avatar-123",
        };

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: "",
          avatarPublicId: "",
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: mockFile.path,
          avatarPublicId: mockFile.filename,
        });

        const result = await UploadService.uploadAvatar(mockUserId, mockFile);

        expect(UserRepository.updateUser).toHaveBeenCalledWith(mockUserId, {
          avatar: mockFile.path,
          avatarPublicId: mockFile.filename,
        });
        expect(result).toBe(mockFile.path);
        expect(mediaQueue.add).not.toHaveBeenCalled();
      });

      it("should extract public ID from Cloudinary URL when URL string is passed", async () => {
        const url = "https://res.cloudinary.com/demo/image/upload/v1612345/chat_avatars/user-abc-456.jpg";

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: "",
          avatarPublicId: "",
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: url,
          avatarPublicId: "chat_avatars/user-abc-456",
        });

        await UploadService.uploadAvatar(mockUserId, url);

        expect(UserRepository.updateUser).toHaveBeenCalledWith(mockUserId, {
          avatar: url,
          avatarPublicId: "chat_avatars/user-abc-456",
        });
      });

      it("should queue deletion using stored avatarPublicId (JOBS.DELETE_MEDIA) when replacing avatar", async () => {
        const oldPublicId = "chat_avatars/old-avatar-999";
        const oldUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/old-avatar-999.jpg";
        const newUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/new-avatar-111.jpg";
        const newFile = {
          path: newUrl,
          filename: "chat_avatars/new-avatar-111",
        };

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: oldUrl,
          avatarPublicId: oldPublicId,
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: newUrl,
          avatarPublicId: "chat_avatars/new-avatar-111",
        });

        await UploadService.uploadAvatar(mockUserId, newFile);

        // Deletion must use stored public ID with JOBS.DELETE_MEDIA, NOT the URL
        expect(mediaQueue.add).toHaveBeenCalledTimes(1);
        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
          publicId: oldPublicId,
          resourceType: "image",
        });
      });

      it("should fallback to JOBS.DELETE_AVATAR with old URL when legacy record lacks avatarPublicId", async () => {
        const oldUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/legacy-avatar.jpg";
        const newUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/new-avatar.jpg";

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: oldUrl,
          avatarPublicId: "", // Legacy user without stored public ID
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: newUrl,
          avatarPublicId: "chat_avatars/new-avatar",
        });

        await UploadService.uploadAvatar(mockUserId, newUrl);

        // Legacy fallback must enqueue DELETE_AVATAR
        expect(mediaQueue.add).toHaveBeenCalledTimes(1);
        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_AVATAR, {
          publicId: oldUrl,
        });
      });

      it("should NOT queue deletion if avatar URL is unchanged", async () => {
        const sameUrl = "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/same-avatar.jpg";

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: sameUrl,
          avatarPublicId: "chat_avatars/same-avatar",
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          avatar: sameUrl,
          avatarPublicId: "chat_avatars/same-avatar",
        });

        await UploadService.uploadAvatar(mockUserId, sameUrl);

        expect(mediaQueue.add).not.toHaveBeenCalled();
      });
    });

    describe("Cover Image Upload & Replacement", () => {
      it("should persist coverImage and coverImagePublicId when uploading cover image", async () => {
        const mockFile = {
          path: "https://res.cloudinary.com/cloud/image/upload/v1/cover_images/user-cover-123.jpg",
          filename: "cover_images/user-cover-123",
        };

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          coverImage: "",
          coverImagePublicId: "",
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          coverImage: mockFile.path,
          coverImagePublicId: mockFile.filename,
        });

        const result = await UploadService.uploadCoverImage(mockUserId, mockFile);

        expect(UserRepository.updateUser).toHaveBeenCalledWith(mockUserId, {
          coverImage: mockFile.path,
          coverImagePublicId: mockFile.filename,
        });
        expect(result).toEqual({ coverUrl: mockFile.path });
      });

      it("should queue deletion using stored coverImagePublicId when replacing cover image", async () => {
        const oldPublicId = "cover_images/old-cover-777";
        const oldUrl = "https://res.cloudinary.com/cloud/image/upload/v1/cover_images/old-cover-777.jpg";
        const newUrl = "https://res.cloudinary.com/cloud/image/upload/v1/cover_images/new-cover-888.jpg";

        UserRepository.findById.mockResolvedValueOnce({
          _id: mockUserId,
          coverImage: oldUrl,
          coverImagePublicId: oldPublicId,
        });

        UserRepository.updateUser.mockResolvedValueOnce({
          _id: mockUserId,
          coverImage: newUrl,
          coverImagePublicId: "cover_images/new-cover-888",
        });

        await UploadService.uploadCoverImage(mockUserId, null, { coverUrl: newUrl });

        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
          publicId: oldPublicId,
          resourceType: "image",
        });
      });
    });
  });

  describe("Issue 2: Disappearing Message Cleanup Backlog Drain", () => {
    it("should process multiple batches until backlog is drained (batch returned < batchSize)", async () => {
      const createBatch = (count, prefix) =>
        Array.from({ length: count }, (_, i) => ({
          _id: `msg-${prefix}-${i}`,
          isDisappearing: true,
          mediaDetails: {
            publicId: `chat_attachments/${prefix}-${i}`,
            resourceType: "image",
          },
        }));

      // Simulate 3 batches: 500, 500, and 200 (Total 1,200)
      const batch1 = createBatch(500, "b1");
      const batch2 = createBatch(500, "b2");
      const batch3 = createBatch(200, "b3");

      MessageRepository.findExpiredDisappearingMessages
        .mockResolvedValueOnce(batch1)
        .mockResolvedValueOnce(batch2)
        .mockResolvedValueOnce(batch3);

      MessageRepository.deleteMessagesByIds
        .mockResolvedValueOnce({ deletedCount: 500 })
        .mockResolvedValueOnce({ deletedCount: 500 })
        .mockResolvedValueOnce({ deletedCount: 200 });

      const result = await processDisappearingMessages(500, 20);

      // Verify it made exactly 3 calls and drained the 1,200 messages
      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(3);
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledTimes(3);
      expect(result.processedCount).toBe(1200);
      expect(result.mediaCount).toBe(1200);
      expect(result.backlogRemains).toBe(false);
    });

    it("should stop safely at MAX_ITERATIONS when backlog exceeds safety limit", async () => {
      const fullBatch = Array.from({ length: 50 }, (_, i) => ({
        _id: `msg-batch-${i}`,
        isDisappearing: true,
      }));

      // Always return 50 items (full batch for batchSize=50)
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValue(fullBatch);
      MessageRepository.deleteMessagesByIds.mockResolvedValue({ deletedCount: 50 });

      // Run with batchSize=50, maxIterations=3
      const result = await processDisappearingMessages(50, 3);

      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(3);
      expect(result.processedCount).toBe(150);
      expect(result.backlogRemains).toBe(true);
    });

    it("should exit immediately without looping when no expired messages exist", async () => {
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce([]);

      const result = await processDisappearingMessages(500, 20);

      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(1);
      expect(MessageRepository.deleteMessagesByIds).not.toHaveBeenCalled();
      expect(result.processedCount).toBe(0);
      expect(result.mediaCount).toBe(0);
      expect(result.backlogRemains).toBe(false);
    });
  });

  describe("Issue 3: Permanent Account Purge & Media Preservation", () => {
    it("should delete personal avatar & cover using stored public ID in USER.PERMANENTLY_DELETED", async () => {
      const testBus = new EventEmitter();
      testBus.onUnique = testBus.on; // Mock onUnique
      registerUserEvents(testBus);

      testBus.emit(EVENT_CONSTANTS.USER.PERMANENTLY_DELETED, {
        userId: mockUserId,
        avatarPublicId: "chat_avatars/user-final-avatar",
        coverImagePublicId: "cover_images/user-final-cover",
      });

      // Allow async event handler to complete
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_avatars/user-final-avatar",
        resourceType: "image",
      });
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "cover_images/user-final-cover",
        resourceType: "image",
      });
    });

    it("should use legacy DELETE_AVATAR when USER.PERMANENTLY_DELETED provides URL", async () => {
      const testBus = new EventEmitter();
      testBus.onUnique = testBus.on;
      registerUserEvents(testBus);

      testBus.emit(EVENT_CONSTANTS.USER.PERMANENTLY_DELETED, {
        userId: mockUserId,
        avatarPublicId: "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/legacy.jpg",
        coverImagePublicId: "https://res.cloudinary.com/cloud/image/upload/v1/cover_images/legacy.jpg",
      });

      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_AVATAR, {
        publicId: "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/legacy.jpg",
        resourceType: "image",
      });
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_AVATAR, {
        publicId: "https://res.cloudinary.com/cloud/image/upload/v1/cover_images/legacy.jpg",
        resourceType: "image",
      });
    });
  });
});
