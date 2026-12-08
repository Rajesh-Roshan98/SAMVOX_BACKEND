const mongoose = require("mongoose");
const Message = require("../../src/models/Message");
const MessageService = require("../../src/services/messageService");
const MessageRepository = require("../../src/repositories/messageRepository");
const ChatRepository = require("../../src/repositories/chatRepository");
const GroupRepository = require("../../src/repositories/groupRepository");
const CacheService = require("../../src/services/cacheService");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS, STATUS_CODES, EVENT_CONSTANTS } = require("../../src/constants");
const { extractMessageMedia, extractBulkMessagesMedia } = require("../../src/utils/mediaExtractor");
const startCleanupJob = require("../../src/jobs/cleanupJob");
const ApiError = require("../../src/utils/ApiError");

jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/services/cacheService");
jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
}));
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn().mockResolvedValue(true),
  },
}));

describe("Phase 4: Message Media Lifecycle & Disappearing Message Cleanup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Message Model Schema Indexes", () => {
    it("should NOT have a TTL index on expiresAt (expireAfterSeconds: 0)", () => {
      const indexes = Message.schema.indexes();
      const ttlIndex = indexes.find(
        ([fields, options]) => fields.expiresAt === 1 && options && options.expireAfterSeconds !== undefined
      );
      expect(ttlIndex).toBeUndefined();
    });

    it("should have a compound query index on { isDisappearing: 1, expiresAt: 1 }", () => {
      const indexes = Message.schema.indexes();
      const compoundIndex = indexes.find(
        ([fields]) => fields.isDisappearing === 1 && fields.expiresAt === 1
      );
      expect(compoundIndex).toBeDefined();
    });
  });

  describe("2. MediaExtractor Utility", () => {
    it("should extract single mediaDetails with exact publicId and resourceType", () => {
      const msg = {
        _id: "msg1",
        mediaDetails: {
          publicId: "chat_attachments/img-001",
          resourceType: "image",
          fileName: "photo.jpg",
        },
      };

      const result = extractMessageMedia(msg);
      expect(result).toEqual([
        { publicId: "chat_attachments/img-001", resourceType: "image" },
      ]);
    });

    it("should extract multiple attachments and deduplicate", () => {
      const msg = {
        _id: "msg2",
        attachments: [
          { publicId: "chat_attachments/att-1", resourceType: "image" },
          { publicId: "chat_attachments/att-2", resourceType: "video" },
          { publicId: "chat_attachments/att-1", resourceType: "image" }, // duplicate
        ],
      };

      const result = extractMessageMedia(msg);
      expect(result).toHaveLength(2);
      expect(result).toEqual([
        { publicId: "chat_attachments/att-1", resourceType: "image" },
        { publicId: "chat_attachments/att-2", resourceType: "video" },
      ]);
    });

    it("should combine mediaDetails and attachments without duplicating", () => {
      const msg = {
        _id: "msg3",
        mediaDetails: { publicId: "chat_attachments/common", resourceType: "image" },
        attachments: [
          { publicId: "chat_attachments/common", resourceType: "image" },
          { publicId: "chat_attachments/extra", resourceType: "raw" },
        ],
      };

      const result = extractMessageMedia(msg);
      expect(result).toHaveLength(2);
      expect(result).toEqual([
        { publicId: "chat_attachments/common", resourceType: "image" },
        { publicId: "chat_attachments/extra", resourceType: "raw" },
      ]);
    });

    it("should safely skip legacy media lacking publicId without fabricating identifiers", () => {
      const legacyMsg = {
        _id: "msg-legacy",
        mediaUrl: "https://res.cloudinary.com/cloud/image/upload/v1/old.jpg",
        mediaDetails: { fileName: "old.jpg", size: 1000 }, // no publicId
        attachments: [{ url: "https://res.cloudinary.com/cloud/image/upload/v1/att.jpg" }],
      };

      const result = extractMessageMedia(legacyMsg);
      expect(result).toEqual([]);
    });

    it("should return empty array for message without media", () => {
      const textMsg = { _id: "msg-text", content: "Hello world" };
      expect(extractMessageMedia(textMsg)).toEqual([]);
    });

    it("should extract bulk media across multiple messages", () => {
      const messages = [
        { mediaDetails: { publicId: "id-1", resourceType: "image" } },
        { content: "Text only" },
        { attachments: [{ publicId: "id-2", resourceType: "video" }] },
      ];

      const bulkResult = extractBulkMessagesMedia(messages);
      expect(bulkResult).toEqual([
        { publicId: "id-1", resourceType: "image" },
        { publicId: "id-2", resourceType: "video" },
      ]);
    });
  });

  describe("3. MessageService Deletion Lifecycle", () => {
    const mockSenderId = "507f1f77bcf86cd799439011";
    const mockCurrentUser = { _id: mockSenderId, role: "user" };
    const mockMessageId = "607f1f77bcf86cd799439022";
    const mockTargetId = "707f1f77bcf86cd799439033";

    describe("A. Delete-for-Me", () => {
      it("should NOT enqueue media deletion when deletedForEveryone is false", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: mockSenderId },
          mediaDetails: { publicId: "chat_attachments/shared-img", resourceType: "image" },
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        ChatRepository.findChatById.mockResolvedValueOnce({
          _id: mockTargetId,
          participants: [{ userId: mockSenderId }],
        });
        MessageRepository.softDeleteMessage.mockResolvedValueOnce({
          ...mockMessage,
          deletedForUsers: [mockSenderId],
        });

        const result = await MessageService.softDeleteMessage(mockMessageId, false, mockCurrentUser);

        // Verify media was NOT queued for deletion
        expect(mediaQueue.add).not.toHaveBeenCalled();
        expect(MessageRepository.softDeleteMessage).toHaveBeenCalledWith(mockMessageId, false, mockSenderId);
        expect(result).toBeDefined();
      });
    });

    describe("B. Delete-for-Everyone", () => {
      it("should enqueue single media deletion (JOBS.DELETE_MEDIA) after successful DB update", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: mockSenderId },
          mediaDetails: { publicId: "chat_attachments/single-img", resourceType: "image" },
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        ChatRepository.findChatById.mockResolvedValueOnce({
          _id: mockTargetId,
          participants: [{ userId: mockSenderId }],
        });
        MessageRepository.softDeleteMessage.mockResolvedValueOnce({
          ...mockMessage,
          deletedForEveryone: true,
          content: "This message was deleted",
          mediaDetails: null,
          mediaUrl: null,
          attachments: [],
        });

        await MessageService.softDeleteMessage(mockMessageId, true, mockCurrentUser);

        // Verify DB update happened
        expect(MessageRepository.softDeleteMessage).toHaveBeenCalledWith(mockMessageId, true, mockSenderId);

        // Verify single media queued
        expect(mediaQueue.add).toHaveBeenCalledTimes(1);
        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
          publicId: "chat_attachments/single-img",
          resourceType: "image",
        });
      });

      it("should enqueue bulk media deletion (JOBS.DELETE_BULK_MEDIA) for multiple attachments", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Group",
          sender: { _id: mockSenderId },
          attachments: [
            { publicId: "chat_attachments/att-1", resourceType: "image" },
            { publicId: "chat_attachments/att-2", resourceType: "video" },
          ],
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        GroupRepository.findById.mockResolvedValueOnce({
          _id: mockTargetId,
          creator: mockSenderId,
          admins: [mockSenderId],
          members: [{ user: mockSenderId, role: "creator" }],
        });
        MessageRepository.softDeleteMessage.mockResolvedValueOnce({
          ...mockMessage,
          deletedForEveryone: true,
          content: "This message was deleted",
          attachments: [],
        });

        await MessageService.softDeleteMessage(mockMessageId, true, mockCurrentUser);

        expect(mediaQueue.add).toHaveBeenCalledTimes(1);
        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
          files: [
            { publicId: "chat_attachments/att-1", resourceType: "image" },
            { publicId: "chat_attachments/att-2", resourceType: "video" },
          ],
        });
      });

      it("should NOT enqueue media deletion if message has no media", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: mockSenderId },
          content: "Plain text message",
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        ChatRepository.findChatById.mockResolvedValueOnce({
          _id: mockTargetId,
          participants: [{ userId: mockSenderId }],
        });
        MessageRepository.softDeleteMessage.mockResolvedValueOnce({
          ...mockMessage,
          deletedForEveryone: true,
          content: "This message was deleted",
        });

        await MessageService.softDeleteMessage(mockMessageId, true, mockCurrentUser);

        expect(mediaQueue.add).not.toHaveBeenCalled();
      });

      it("should enforce authorization: reject non-sender attempting Delete-for-Everyone", async () => {
        const otherUserId = "507f1f77bcf86cd799439099";
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: otherUserId }, // different user
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);

        await expect(
          MessageService.softDeleteMessage(mockMessageId, true, mockCurrentUser)
        ).rejects.toThrow(ApiError);

        expect(MessageRepository.softDeleteMessage).not.toHaveBeenCalled();
        expect(mediaQueue.add).not.toHaveBeenCalled();
      });
    });

    describe("C. Hard Delete (deleteMessage)", () => {
      it("should collect media before DB deletion and enqueue media after confirmed DB deletion", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: mockSenderId },
          mediaDetails: { publicId: "chat_attachments/hard-del-media", resourceType: "image" },
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        MessageRepository.deleteMessage.mockResolvedValueOnce(mockMessage);

        await MessageService.deleteMessage(mockMessageId, mockCurrentUser);

        // Verify DB deletion was executed
        expect(MessageRepository.deleteMessage).toHaveBeenCalledWith(mockMessageId);

        // Verify media queued
        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
          publicId: "chat_attachments/hard-del-media",
          resourceType: "image",
        });
      });

      it("should handle bulk media on hard delete", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Group",
          sender: { _id: mockSenderId },
          attachments: [
            { publicId: "group_media/1", resourceType: "image" },
            { publicId: "group_media/2", resourceType: "raw" },
          ],
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        MessageRepository.deleteMessage.mockResolvedValueOnce(mockMessage);

        await MessageService.deleteMessage(mockMessageId, mockCurrentUser);

        expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
          files: [
            { publicId: "group_media/1", resourceType: "image" },
            { publicId: "group_media/2", resourceType: "raw" },
          ],
        });
      });

      it("should handle legacy message without publicId safely without enqueuing", async () => {
        const mockMessage = {
          _id: mockMessageId,
          targetId: mockTargetId,
          targetModel: "Chat",
          sender: { _id: mockSenderId },
          mediaUrl: "https://res.cloudinary.com/demo/image/upload/legacy.jpg",
          mediaDetails: { fileName: "legacy.jpg" }, // no publicId
        };

        MessageRepository.getMessageById.mockResolvedValueOnce(mockMessage);
        MessageRepository.deleteMessage.mockResolvedValueOnce(mockMessage);

        await MessageService.deleteMessage(mockMessageId, mockCurrentUser);

        expect(MessageRepository.deleteMessage).toHaveBeenCalledWith(mockMessageId);
        expect(mediaQueue.add).not.toHaveBeenCalled();
      });
    });
  });

  describe("4. Disappearing Message Cleanup Job", () => {
    it("should find expired disappearing messages, collect media, enqueue DELETE_BULK_MEDIA, and delete message records", async () => {
      const expiredMsgs = [
        {
          _id: "exp-1",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 10000),
          mediaDetails: { publicId: "chat_attachments/exp-img", resourceType: "image" },
        },
        {
          _id: "exp-2",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 5000),
          attachments: [
            { publicId: "chat_attachments/exp-vid", resourceType: "video" },
          ],
        },
        {
          _id: "exp-3",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 1000),
          content: "Text only message",
        },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(expiredMsgs);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 3 });

      const result = await startCleanupJob.processDisappearingMessages();

      // Verify media collection and bulk queueing
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [
          { publicId: "chat_attachments/exp-img", resourceType: "image" },
          { publicId: "chat_attachments/exp-vid", resourceType: "video" },
        ],
      });

      // Verify DB records deleted
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-1", "exp-2", "exp-3"]);
      expect(result.processedCount).toBe(3);
      expect(result.mediaCount).toBe(2);
    });

    it("should safely process expired messages when none contain media", async () => {
      const textOnlyExpired = [
        { _id: "exp-text-1", isDisappearing: true, expiresAt: new Date(Date.now() - 1000) },
        { _id: "exp-text-2", isDisappearing: true, expiresAt: new Date(Date.now() - 2000) },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(textOnlyExpired);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 2 });

      const result = await startCleanupJob.processDisappearingMessages();

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-text-1", "exp-text-2"]);
      expect(result.processedCount).toBe(2);
      expect(result.mediaCount).toBe(0);
    });

    it("should handle empty expired messages list gracefully", async () => {
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce([]);

      const result = await startCleanupJob.processDisappearingMessages();

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(MessageRepository.deleteMessagesByIds).not.toHaveBeenCalled();
      expect(result.processedCount).toBe(0);
    });

    it("should skip legacy media lacking publicId without crashing cleanup", async () => {
      const mixedExpired = [
        {
          _id: "exp-legacy",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 1000),
          mediaUrl: "https://res.cloudinary.com/cloud/old.jpg",
          mediaDetails: { fileName: "old.jpg" }, // no publicId
        },
        {
          _id: "exp-valid",
          isDisappearing: true,
          expiresAt: new Date(Date.now() - 1000),
          mediaDetails: { publicId: "chat_attachments/valid-media", resourceType: "image" },
        },
      ];

      MessageRepository.findExpiredDisappearingMessages.mockResolvedValueOnce(mixedExpired);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 2 });

      const result = await startCleanupJob.processDisappearingMessages();

      // Only valid media should be queued
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [{ publicId: "chat_attachments/valid-media", resourceType: "image" }],
      });
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["exp-legacy", "exp-valid"]);
      expect(result.processedCount).toBe(2);
      expect(result.mediaCount).toBe(1);
    });
  });

  describe("5. Soft-Deleted Message Purge (Weekly)", () => {
    it("should collect media from eligible soft-deleted messages and enqueue DELETE_BULK_MEDIA before hard deletion", async () => {
      const softDeletedMessages = [
        {
          _id: "sd-1",
          deletedForEveryone: true,
          mediaDetails: { publicId: "chat_attachments/sd-img", resourceType: "image" },
        },
        {
          _id: "sd-2",
          deletedForEveryone: true,
          attachments: [{ publicId: "chat_attachments/sd-vid", resourceType: "video" }],
        },
      ];

      MessageRepository.findEligibleSoftDeletedMessages.mockResolvedValueOnce(softDeletedMessages);
      MessageRepository.deleteMessagesByIds.mockResolvedValueOnce({ deletedCount: 2 });

      const result = await startCleanupJob.processSoftDeletedMessages(new Date());

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_BULK_MEDIA, {
        files: [
          { publicId: "chat_attachments/sd-img", resourceType: "image" },
          { publicId: "chat_attachments/sd-vid", resourceType: "video" },
        ],
      });
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["sd-1", "sd-2"]);
      expect(result.processedCount).toBe(2);
      expect(result.mediaCount).toBe(2);
    });

    it("should handle empty eligible soft-deleted messages without error", async () => {
      MessageRepository.findEligibleSoftDeletedMessages.mockResolvedValueOnce([]);

      const result = await startCleanupJob.processSoftDeletedMessages(new Date());

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(MessageRepository.deleteMessagesByIds).not.toHaveBeenCalled();
      expect(result.processedCount).toBe(0);
    });
  });
});
