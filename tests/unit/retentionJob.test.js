const cron = require("node-cron");
const startCleanupJob = require("../../src/jobs/cleanupJob");
const MessageRepository = require("../../src/repositories/messageRepository");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS, APP_CONSTANTS } = require("../../src/constants");

jest.mock("node-cron");
jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

describe("UNIT-JOB: Retention & Disappearing Messages Cron Cleanup Job", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. processDisappearingMessages", () => {
    it("should return zero processed when no expired disappearing messages exist", async () => {
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValue([]);

      const result = await startCleanupJob.processDisappearingMessages(500, 5);

      expect(result).toEqual({
        processedCount: 0,
        mediaCount: 0,
        backlogRemains: false,
      });
      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(1);
      expect(MessageRepository.deleteMessagesByIds).not.toHaveBeenCalled();
      expect(mediaQueue.add).not.toHaveBeenCalled();
    });

    it("should extract media, queue bulk deletion, and hard delete expired messages", async () => {
      const mockExpiredBatch = [
        {
          _id: "msg-001",
          type: "text",
          content: "Disappearing text",
          mediaDetails: null,
          attachments: [],
        },
        {
          _id: "msg-002",
          type: "image",
          content: "Disappearing photo",
          mediaDetails: {
            url: "https://res.cloudinary.com/samvox/image/upload/v1234/samvox/messages/photo1.jpg",
            publicId: "samvox/messages/photo1",
            resourceType: "image",
          },
          attachments: [],
        },
        {
          _id: "msg-003",
          type: "file",
          content: "Disappearing doc",
          mediaDetails: null,
          attachments: [
            {
              fileUrl: "https://res.cloudinary.com/samvox/raw/upload/v1234/samvox/messages/contract.pdf",
              publicId: "samvox/messages/contract",
              resourceType: "raw",
            },
          ],
        },
      ];

      // Single batch under batchSize (batchSize = 10)
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValue(mockExpiredBatch);
      MessageRepository.deleteMessagesByIds.mockResolvedValue({ deletedCount: 3 });

      const result = await startCleanupJob.processDisappearingMessages(10, 5);

      expect(result.processedCount).toBe(3);
      expect(result.mediaCount).toBe(2);
      expect(result.backlogRemains).toBe(false);

      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["msg-001", "msg-002", "msg-003"]);
      expect(mediaQueue.add).toHaveBeenCalledWith(
        JOBS.DELETE_BULK_MEDIA,
        expect.objectContaining({
          files: expect.arrayContaining([
            expect.objectContaining({ publicId: "samvox/messages/photo1" }),
            expect.objectContaining({ publicId: "samvox/messages/contract" }),
          ]),
        })
      );
    });

    it("should process multiple batches sequentially until drained", async () => {
      const batch1 = [
        { _id: "m-1", mediaDetails: null, attachments: [] },
        { _id: "m-2", mediaDetails: null, attachments: [] },
      ];
      const batch2 = [
        { _id: "m-3", mediaDetails: null, attachments: [] },
      ];

      MessageRepository.findExpiredDisappearingMessages
        .mockResolvedValueOnce(batch1) // length 2 === batchSize 2 -> triggers next iteration
        .mockResolvedValueOnce(batch2); // length 1 < batchSize 2 -> completes

      MessageRepository.deleteMessagesByIds
        .mockResolvedValueOnce({ deletedCount: 2 })
        .mockResolvedValueOnce({ deletedCount: 1 });

      const result = await startCleanupJob.processDisappearingMessages(2, 5);

      expect(result.processedCount).toBe(3);
      expect(result.mediaCount).toBe(0);
      expect(result.backlogRemains).toBe(false);
      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(2);
    });

    it("should stop and signal backlogRemains=true when maxIterations limit is reached", async () => {
      const fullBatch = [
        { _id: "m-1", mediaDetails: null, attachments: [] },
        { _id: "m-2", mediaDetails: null, attachments: [] },
      ];

      // Return full batches continuously
      MessageRepository.findExpiredDisappearingMessages.mockResolvedValue(fullBatch);
      MessageRepository.deleteMessagesByIds.mockResolvedValue({ deletedCount: 2 });

      const result = await startCleanupJob.processDisappearingMessages(2, 2);

      expect(result.processedCount).toBe(4);
      expect(result.backlogRemains).toBe(true);
      expect(MessageRepository.findExpiredDisappearingMessages).toHaveBeenCalledTimes(2);
    });

    it("should propagate errors if MessageRepository fails", async () => {
      MessageRepository.findExpiredDisappearingMessages.mockRejectedValue(
        new Error("Database connection dropped")
      );

      await expect(startCleanupJob.processDisappearingMessages(500, 5)).rejects.toThrow(
        "Database connection dropped"
      );
    });
  });

  describe("2. processSoftDeletedMessages", () => {
    it("should return zero when no eligible soft-deleted messages are found", async () => {
      MessageRepository.findEligibleSoftDeletedMessages.mockResolvedValue([]);

      const result = await startCleanupJob.processSoftDeletedMessages();

      expect(result).toEqual({ processedCount: 0, mediaCount: 0 });
      expect(MessageRepository.deleteMessagesByIds).not.toHaveBeenCalled();
    });

    it("should purge eligible soft-deleted messages and enqueue media", async () => {
      const mockSoftDeleted = [
        {
          _id: "soft-1",
          mediaDetails: {
            url: "https://cloudinary.com/test.png",
            publicId: "samvox/messages/img1",
            resourceType: "image",
          },
          attachments: [],
        },
      ];

      MessageRepository.findEligibleSoftDeletedMessages.mockResolvedValue(mockSoftDeleted);
      MessageRepository.deleteMessagesByIds.mockResolvedValue({ deletedCount: 1 });

      const result = await startCleanupJob.processSoftDeletedMessages(new Date());

      expect(result.processedCount).toBe(1);
      expect(result.mediaCount).toBe(1);
      expect(mediaQueue.add).toHaveBeenCalledWith(
        JOBS.DELETE_BULK_MEDIA,
        expect.objectContaining({
          files: expect.arrayContaining([
            expect.objectContaining({ publicId: "samvox/messages/img1" }),
          ]),
        })
      );
      expect(MessageRepository.deleteMessagesByIds).toHaveBeenCalledWith(["soft-1"]);
    });
  });

  describe("3. resolveMediaPublicId Helper", () => {
    it("should return storedPublicId directly if non-empty string", () => {
      expect(
        startCleanupJob.resolveMediaPublicId("samvox/avatars/user123", "http://old-url.com")
      ).toBe("samvox/avatars/user123");
    });

    it("should extract folder and public ID from standard Cloudinary URL", () => {
      const url = "https://res.cloudinary.com/demo/image/upload/v1612345678/samvox/media/chat_img.webp";
      expect(startCleanupJob.resolveMediaPublicId(null, url)).toBe("samvox/media/chat_img");
    });

    it("should return null for invalid or null inputs", () => {
      expect(startCleanupJob.resolveMediaPublicId(null, null)).toBeNull();
      expect(startCleanupJob.resolveMediaPublicId("", "   ")).toBeNull();
    });
  });

  describe("4. startCleanupJob Cron Registration", () => {
    it("should schedule daily, weekly, and disappearing message cron tasks", () => {
      cron.schedule.mockImplementation(jest.fn());

      startCleanupJob();

      const scheduledPatterns = cron.schedule.mock.calls.map((call) => call[0]);
      expect(scheduledPatterns).toContain("0 0 * * *"); // Daily midnight cleanup
      expect(scheduledPatterns).toContain("0 0 * * 0"); // Weekly Sunday midnight cleanup
      expect(scheduledPatterns).toContain("*/10 * * * *"); // Disappearing messages every 10 min
    });
  });
});
