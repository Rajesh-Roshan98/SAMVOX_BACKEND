jest.mock("../../src/config/envConfig", () => ({
  ...jest.requireActual("../../src/config/envConfig"),
  redisEnabled: false,
}));

const mongoose = require("mongoose");
const cloudinary = require("../../src/config/cloudinaryConfig");
const CloudinaryService = require("../../src/services/cloudinaryService");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS, STATUS_CODES } = require("../../src/constants");
const UploadDTO = require("../../src/dto/upload.dto");
const UploadMapper = require("../../src/mappers/uploadMapper");
const MessageDTO = require("../../src/dto/message.dto");
const MessageMapper = require("../../src/mappers/messageMapper");
const MessageService = require("../../src/services/messageService");
const MessageRepository = require("../../src/repositories/messageRepository");
const ChatRepository = require("../../src/repositories/chatRepository");
const startCleanupJob = require("../../src/jobs/cleanupJob");
const ApiError = require("../../src/utils/ApiError");

// Mock dependencies
jest.mock("../../src/config/cloudinaryConfig", () => ({
  uploader: {
    destroy: jest.fn(),
  },
  api: {
    delete_resources: jest.fn(),
  },
}));

jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/repositories/chatRepository", () => ({
  findChatByParticipants: jest.fn(),
  findDirectChat: jest.fn(),
  findChatById: jest.fn(),
  createChat: jest.fn(),
  findById: jest.fn(),
}));
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/repositories/userRepository", () => ({
  findById: jest.fn().mockResolvedValue({
    _id: "u",
    isActive: true,
    isDeleted: false,
    blockedUsers: [],
  }),
}));
jest.mock("../../src/services/cacheService", () => ({
  verifyUploadOwner: jest.fn().mockResolvedValue(true),
  clearChatCacheO1: jest.fn().mockResolvedValue(true),
  getChatCacheVersion: jest.fn().mockResolvedValue(1),
  getChatMessageCache: jest.fn().mockResolvedValue(null),
  setChatMessageCache: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
}));
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn().mockResolvedValue(true),
  },
}));

describe("Phase 5: Media Lifecycle & Production Verification Suite", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // 1. UPLOAD METADATA PIPELINE TO MESSAGE CREATION (Section 11 & 19)
  // =========================================================================
  describe("1. Upload Metadata Pipeline to Message Creation", () => {
    it("Test 1: should preserve all media metadata from single upload through message creation and response mapping", async () => {
      const currentUserId = new mongoose.Types.ObjectId().toString();
      const receiverId = new mongoose.Types.ObjectId().toString();
      const mockChatId = new mongoose.Types.ObjectId().toString();

      // Step 1: Upload simulation (Multer output)
      const multerFile = {
        path: "https://res.cloudinary.com/test-cloud/image/upload/v1/samvox/attachments/media-usr1-1001.jpg",
        filename: "samvox/attachments/media-usr1-1001",
        mimetype: "image/jpeg",
        size: 1048576,
        originalname: "photo.jpg",
      };

      const mediaAttachmentDto = UploadDTO.toMediaAttachment(multerFile);
      const uploadResponse = UploadMapper.toUploadResponse(mediaAttachmentDto);

      expect(uploadResponse.url).toBe(multerFile.path);
      expect(uploadResponse.publicId).toBe("samvox/attachments/media-usr1-1001");
      expect(uploadResponse.resourceType).toBe("image");
      expect(uploadResponse.fileName).toBe("photo.jpg");
      expect(uploadResponse.mimeType).toBe("image/jpeg");
      expect(uploadResponse.size).toBe(1048576);

      // Step 2: Client sends message referencing the uploaded media
      const rawRequestBody = {
        targetId: receiverId,
        targetModel: "Chat",
        content: "Here is the photo",
        mediaUrl: uploadResponse.url,
        mediaDetails: {
          publicId: uploadResponse.publicId,
          resourceType: uploadResponse.resourceType,
          fileName: uploadResponse.fileName,
          mimeType: uploadResponse.mimeType,
          size: uploadResponse.size,
          duration: 0,
        },
      };

      ChatRepository.findDirectChat.mockResolvedValueOnce({
        _id: mockChatId,
        participants: [currentUserId, receiverId],
      });

      MessageRepository.createMessage.mockImplementationOnce(async (payload) => ({
        ...payload,
        _id: new mongoose.Types.ObjectId().toString(),
        createdAt: new Date(),
      }));

      const createdMessage = await MessageService.sendMessage({
        ...rawRequestBody,
        sender: currentUserId,
      });

      expect(createdMessage.mediaUrl).toBe(uploadResponse.url);
      expect(createdMessage.mediaDetails).toBeDefined();
      expect(createdMessage.mediaDetails.publicId).toBe("samvox/attachments/media-usr1-1001");
      expect(createdMessage.mediaDetails.resourceType).toBe("image");
      expect(createdMessage.mediaDetails.fileName).toBe("photo.jpg");
      expect(createdMessage.mediaDetails.size).toBe(1048576);
    });

    it("Test 2: should preserve all 3 publicIds and resourceTypes when uploading multiple attachments", async () => {
      const currentUserId = new mongoose.Types.ObjectId().toString();
      const receiverId = new mongoose.Types.ObjectId().toString();
      const mockChatId = new mongoose.Types.ObjectId().toString();

      // Step 1: Multiple Multer files
      const multerFiles = [
        {
          path: "https://res.cloudinary.com/test-cloud/image/upload/v1/samvox/attachments/bulk-usr-1.jpg",
          filename: "samvox/attachments/bulk-usr-1",
          mimetype: "image/png",
          size: 200000,
          originalname: "image1.png",
        },
        {
          path: "https://res.cloudinary.com/test-cloud/video/upload/v1/samvox/attachments/bulk-usr-2.mp4",
          filename: "samvox/attachments/bulk-usr-2",
          mimetype: "video/mp4",
          size: 5000000,
          originalname: "clip.mp4",
        },
        {
          path: "https://res.cloudinary.com/test-cloud/raw/upload/v1/samvox/documents/bulk-usr-3.pdf",
          filename: "samvox/documents/bulk-usr-3",
          mimetype: "application/pdf",
          size: 800000,
          originalname: "doc.pdf",
        },
      ];

      const attachments = multerFiles.map((file) => {
        const dto = UploadDTO.toMediaAttachment(file);
        return UploadMapper.toUploadResponse(dto);
      });

      expect(attachments).toHaveLength(3);
      expect(attachments[0].publicId).toBe("samvox/attachments/bulk-usr-1");
      expect(attachments[0].resourceType).toBe("image");
      expect(attachments[1].publicId).toBe("samvox/attachments/bulk-usr-2");
      expect(attachments[1].resourceType).toBe("video");
      expect(attachments[2].publicId).toBe("samvox/documents/bulk-usr-3");
      expect(attachments[2].resourceType).toBe("raw");

      // Step 2: Message creation with multiple attachments
      ChatRepository.findDirectChat.mockResolvedValueOnce({
        _id: mockChatId,
        participants: [currentUserId, receiverId],
      });

      MessageRepository.createMessage.mockImplementationOnce(async (payload) => ({
        ...payload,
        _id: new mongoose.Types.ObjectId().toString(),
        createdAt: new Date(),
      }));

      const createdMessage = await MessageService.sendMessage({
        targetId: receiverId,
        targetModel: "Chat",
        content: "3 files attached",
        attachments,
        sender: currentUserId,
      });

      expect(createdMessage.attachments).toHaveLength(3);
      expect(createdMessage.attachments[0].publicId).toBe("samvox/attachments/bulk-usr-1");
      expect(createdMessage.attachments[0].resourceType).toBe("image");
      expect(createdMessage.attachments[1].publicId).toBe("samvox/attachments/bulk-usr-2");
      expect(createdMessage.attachments[1].resourceType).toBe("video");
      expect(createdMessage.attachments[2].publicId).toBe("samvox/documents/bulk-usr-3");
      expect(createdMessage.attachments[2].resourceType).toBe("raw");
    });
  });

  // =========================================================================
  // 2. MESSAGE MEDIA LIFECYCLE TESTS (Section 19)
  // =========================================================================
  describe("2. Message Media Lifecycle Tests", () => {
    const senderId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const messageId = new mongoose.Types.ObjectId().toString();

    it("Test 3: Delete for Me should preserve message and media, and NOT queue physical deletion", async () => {
      const existingMessage = {
        _id: messageId,
        sender: { _id: senderId },
        targetId: new mongoose.Types.ObjectId().toString(),
        targetModel: "Chat",
        content: "Shared photo",
        mediaUrl: "https://res.cloudinary.com/test-cloud/image/upload/v1/chat_attachments/shared-img.jpg",
        mediaDetails: {
          publicId: "chat_attachments/shared-img",
          resourceType: "image",
        },
        deletedForUsers: [],
      };

      MessageRepository.getMessageById.mockResolvedValueOnce(existingMessage);
      ChatRepository.findChatById.mockResolvedValueOnce({
        _id: existingMessage.targetId,
        participants: [{ userId: senderId }, { userId: otherUserId }],
      });
      MessageRepository.softDeleteMessage.mockResolvedValueOnce({
        ...existingMessage,
        deletedForUsers: [otherUserId],
      });

      const result = await MessageService.softDeleteMessage(messageId, false, { _id: otherUserId });

      expect(MessageRepository.softDeleteMessage).toHaveBeenCalledWith(
        messageId,
        false,
        otherUserId
      );
      // Media queue MUST NOT be called
      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it("Test 4: Delete for Everyone should tombstone message, clear media references, and queue deletion", async () => {
      const existingMessage = {
        _id: messageId,
        sender: { _id: senderId },
        targetId: new mongoose.Types.ObjectId().toString(),
        targetModel: "Chat",
        content: "Delete this photo",
        mediaUrl: "https://res.cloudinary.com/test-cloud/image/upload/v1/chat_attachments/everyone-del.jpg",
        mediaDetails: {
          publicId: "chat_attachments/everyone-del",
          resourceType: "image",
        },
        attachments: [],
      };

      MessageRepository.getMessageById.mockResolvedValueOnce(existingMessage);
      ChatRepository.findChatById.mockResolvedValueOnce({
        _id: existingMessage.targetId,
        participants: [{ userId: senderId }, { userId: otherUserId }],
      });
      MessageRepository.softDeleteMessage.mockResolvedValueOnce({
        ...existingMessage,
        deletedForEveryone: true,
        mediaUrl: null,
        mediaDetails: null,
        attachments: [],
      });

      await MessageService.softDeleteMessage(messageId, true, { _id: senderId });

      // Verify softDeleteMessage called with deletedForEveryone = true
      expect(MessageRepository.softDeleteMessage).toHaveBeenCalledWith(messageId, true, senderId);

      // Verify media queue called with JOBS.DELETE_MEDIA
      expect(mediaQueue.add).toHaveBeenCalledTimes(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_attachments/everyone-del",
        resourceType: "image",
      });
    });

    it("Test 5: Hard deletion should collect all media before DB removal and queue physical deletion", async () => {
      const existingMessage = {
        _id: messageId,
        sender: { _id: senderId },
        targetId: new mongoose.Types.ObjectId().toString(),
        targetModel: "Chat",
        content: "Message to hard delete",
        mediaDetails: {
          publicId: "chat_attachments/hard-item-1",
          resourceType: "image",
        },
        attachments: [
          {
            publicId: "chat_attachments/hard-item-2",
            resourceType: "video",
          },
        ],
      };

      MessageRepository.getMessageById.mockResolvedValueOnce(existingMessage);
      MessageRepository.deleteMessage.mockResolvedValueOnce({ acknowledged: true });

      await MessageService.deleteMessage(messageId, { _id: senderId });

      // DB deletion executed
      expect(MessageRepository.deleteMessage).toHaveBeenCalledWith(messageId);

      // Media deletion queued via JOBS.DELETE_BULK_MEDIA for multiple assets
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [
          { publicId: "chat_attachments/hard-item-1", resourceType: "image" },
          { publicId: "chat_attachments/hard-item-2", resourceType: "video" },
        ],
      });
    });

    it("Test 6: Duplicate media references should be deduplicated before queueing", async () => {
      const existingMessage = {
        _id: messageId,
        sender: { _id: senderId },
        targetId: new mongoose.Types.ObjectId().toString(),
        targetModel: "Chat",
        mediaDetails: {
          publicId: "chat_attachments/duplicate-id",
          resourceType: "image",
        },
        attachments: [
          {
            publicId: "chat_attachments/duplicate-id",
            resourceType: "image",
          },
          {
            publicId: "chat_attachments/duplicate-id",
            resourceType: "image",
          },
        ],
      };

      MessageRepository.getMessageById.mockResolvedValueOnce(existingMessage);
      MessageRepository.deleteMessage.mockResolvedValueOnce({ acknowledged: true });

      await MessageService.deleteMessage(messageId, { _id: senderId });

      // Deduplication collapses 3 identical references to 1
      expect(mediaQueue.add).toHaveBeenCalledTimes(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_attachments/duplicate-id",
        resourceType: "image",
      });
    });
  });

  // =========================================================================
  // 3. DISAPPEARING MESSAGE CLEANUP (Section 20)
  // =========================================================================
  describe("3. Disappearing Message Cleanup Job", () => {
    it("should find expired messages, collect media, queue bulk deletion, and delete documents", async () => {
      const expiredWithMedia = [
        {
          _id: "exp-1",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 10000),
          mediaDetails: {
            publicId: "chat_attachments/exp-photo",
            resourceType: "image",
          },
        },
        {
          _id: "exp-2",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 20000),
          attachments: [
            {
              publicId: "chat_attachments/exp-clip",
              resourceType: "video",
            },
          ],
        },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(expiredWithMedia);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 2 });

      await startCleanupJob.processDisappearingMessages();

      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [
          { publicId: "chat_attachments/exp-photo", resourceType: "image" },
          { publicId: "chat_attachments/exp-clip", resourceType: "video" },
        ],
      });
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-1", "exp-2"]);
    });

    it("should delete expired messages without media cleanly without queueing media jobs", async () => {
      const expiredTextOnly = [
        {
          _id: "exp-text-1",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 5000),
          content: "Text only",
        },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(expiredTextOnly);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 1 });

      await startCleanupJob.processDisappearingMessages();

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-text-1"]);
    });

    it("should safely skip legacy messages without valid publicId without crashing", async () => {
      const expiredLegacy = [
        {
          _id: "exp-leg-1",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 5000),
          mediaDetails: { fileName: "old-pic.jpg" }, // no publicId
        },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(expiredLegacy);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 1 });

      await startCleanupJob.processDisappearingMessages();

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-leg-1"]);
    });
  });

  // =========================================================================
  // 4. WEEKLY SOFT-DELETED MESSAGE PURGE (Section 21)
  // =========================================================================
  describe("4. Weekly Soft-Deleted Message Cleanup", () => {
    it("should purge eligible soft-deleted messages, queue media, and never invoke direct Cloudinary SDK", async () => {
      const eligibleSoftDeleted = [
        {
          _id: "sd-1",
          mediaDetails: { publicId: "chat_attachments/sd-img-1", resourceType: "image" },
        },
        {
          _id: "sd-2",
          attachments: [{ publicId: "chat_attachments/sd-img-2", resourceType: "image" }],
        },
        {
          _id: "sd-3",
          content: "No media message",
        },
      ];

      MessageRepository.findEligibleSoftDeletedMessages.mockResolvedValueOnce(eligibleSoftDeleted);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 3 });

      await startCleanupJob.processSoftDeletedMessages();

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [
          { publicId: "chat_attachments/sd-img-1", resourceType: "image" },
          { publicId: "chat_attachments/sd-img-2", resourceType: "image" },
        ],
      });
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["sd-1", "sd-2", "sd-3"]);

      // Verify no direct calls were made to the Cloudinary SDK
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
      expect(cloudinary.api.delete_resources).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 5. CLOUDINARY SERVICE VERIFICATION (Section 14 & 17)
  // =========================================================================
  describe("5. CloudinaryService Core Operations", () => {
    it("should delete image, video, and raw resource types with invalidate: true", async () => {
      cloudinary.uploader.destroy.mockResolvedValue({ result: "ok" });

      // Image
      await CloudinaryService.deleteMedia({
        publicId: "chat_attachments/img-test",
        resourceType: "image",
      });
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_attachments/img-test",
        { resource_type: "image", invalidate: true }
      );

      // Video
      await CloudinaryService.deleteMedia({
        publicId: "chat_voice_notes/voice-test",
        resourceType: "video",
      });
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_voice_notes/voice-test",
        { resource_type: "video", invalidate: true }
      );

      // Raw
      await CloudinaryService.deleteMedia({
        publicId: "chat_documents/doc-test",
        resourceType: "raw",
      });
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_documents/doc-test",
        { resource_type: "raw", invalidate: true }
      );
    });

    it("should treat 'not found' as idempotent success", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "not found" });

      const result = await CloudinaryService.deleteMedia({
        publicId: "chat_attachments/missing",
        resourceType: "image",
      });

      expect(result.success).toBe(true);
      expect(result.result).toBe("not found");
    });

    it("should re-throw unexpected Cloudinary errors", async () => {
      cloudinary.uploader.destroy.mockRejectedValueOnce(new Error("Cloudinary API network timeout"));

      await expect(
        CloudinaryService.deleteMedia({
          publicId: "chat_attachments/error-test",
          resourceType: "image",
        })
      ).rejects.toThrow("Cloudinary API network timeout");
    });

    it("should perform bulk deletion grouping files correctly by resource type", async () => {
      cloudinary.api.delete_resources.mockResolvedValue({
        deleted: {
          "chat_attachments/img1": "deleted",
          "chat_attachments/img2": "deleted",
        },
      });

      const files = [
        { publicId: "chat_attachments/img1", resourceType: "image" },
        { publicId: "chat_attachments/img2", resourceType: "image" },
      ];

      const res = await CloudinaryService.deleteBulkMedia(files);

      expect(cloudinary.api.delete_resources).toHaveBeenCalledWith(
        ["chat_attachments/img1", "chat_attachments/img2"],
        { resource_type: "image", invalidate: true }
      );
      expect(res.success).toBe(true);
      expect(res.deletedCount).toBe(2);
      expect(res.details["chat_attachments/img1"]).toBe("deleted");
    });
  });

  // =========================================================================
  // 6. MEDIA QUEUE RESILIENCE (Section 13 & 18)
  // =========================================================================
  describe("6. MediaQueue Resilience & Job Handling", () => {
    it("should pass publicId and resourceType to CloudinaryService.deleteMedia in DELETE_MEDIA", async () => {
      const spy = jest.spyOn(CloudinaryService, "deleteMedia").mockResolvedValueOnce({
        success: true,
        publicId: "chat_attachments/test",
      });

      // Directly invoke in-process mock queue handler
      const { mediaQueue: realOrMockQueue } = jest.requireActual("../../src/queues/mediaQueue");
      
      const res = await realOrMockQueue.add(JOBS.DELETE_MEDIA, {
        publicId: "chat_attachments/test",
        resourceType: "image",
      });

      expect(spy).toHaveBeenCalledWith({
        publicId: "chat_attachments/test",
        resourceType: "image",
      });
      expect(res.success).toBe(true);
      spy.mockRestore();
    });

    it("should pass file list to CloudinaryService.deleteBulkMedia in DELETE_BULK_MEDIA", async () => {
      const spy = jest.spyOn(CloudinaryService, "deleteBulkMedia").mockResolvedValueOnce({
        success: true,
        totalRequested: 2,
      });

      const { mediaQueue: realOrMockQueue } = jest.requireActual("../../src/queues/mediaQueue");

      const files = [
        { publicId: "chat_attachments/bulk-1", resourceType: "image" },
        { publicId: "chat_attachments/bulk-2", resourceType: "image" },
      ];

      const res = await realOrMockQueue.add(JOBS.DELETE_BULK_MEDIA, { files });

      expect(spy).toHaveBeenCalledWith(files);
      expect(res.success).toBe(true);
      spy.mockRestore();
    });
  });
});
