const { processUnverifiedZombieAccounts, resolveMediaPublicId } = require("../../src/jobs/cleanupJob");
const User = require("../../src/models/User");
const Settings = require("../../src/models/Settings");
const Session = require("../../src/models/Session");
const Otp = require("../../src/models/Otp");
const Notification = require("../../src/models/Notification");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS } = require("../../src/constants");

jest.mock("../../src/models/User", () => ({
  find: jest.fn(),
  deleteMany: jest.fn(),
}));
jest.mock("../../src/models/Settings", () => ({
  deleteMany: jest.fn(),
}));
jest.mock("../../src/models/Session", () => ({
  deleteMany: jest.fn(),
}));
jest.mock("../../src/models/Otp", () => ({
  deleteMany: jest.fn(),
}));
jest.mock("../../src/models/Notification", () => ({
  deleteMany: jest.fn(),
}));
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

describe("MED-01: Modernized Zombie Account Media Cleanup Audit", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Settings.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Session.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Otp.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Notification.deleteMany.mockResolvedValue({ deletedCount: 0 });
  });

  describe("1. resolveMediaPublicId helper", () => {
    it("should prioritize stored public ID over legacy URL", () => {
      const result = resolveMediaPublicId("chat_avatars/stored-123", "https://res.cloudinary.com/cloud/image/upload/v1/chat_avatars/old-999.jpg");
      expect(result).toBe("chat_avatars/stored-123");
    });

    it("should extract folder and publicId from full Cloudinary URL when stored public ID is missing", () => {
      const avatarUrl = "https://res.cloudinary.com/cloud/image/upload/v1612345/chat_avatars/legacy-avatar.png";
      const coverUrl = "https://res.cloudinary.com/cloud/image/upload/v1612345/cover_images/legacy-cover.jpg";

      expect(resolveMediaPublicId(null, avatarUrl)).toBe("chat_avatars/legacy-avatar");
      expect(resolveMediaPublicId(undefined, coverUrl)).toBe("cover_images/legacy-cover");
    });

    it("should return relative public ID if legacy string is not a URL", () => {
      expect(resolveMediaPublicId("", "chat_avatars/raw-id")).toBe("chat_avatars/raw-id");
    });

    it("should return null for empty, null, or undefined values", () => {
      expect(resolveMediaPublicId(null, null)).toBeNull();
      expect(resolveMediaPublicId("", "")).toBeNull();
      expect(resolveMediaPublicId(undefined, undefined)).toBeNull();
    });
  });

  describe("2. processUnverifiedZombieAccounts media queueing", () => {
    it("should enqueue JOBS.DELETE_MEDIA for stored public IDs and never enqueue legacy JOBS.DELETE_AVATAR", async () => {
      const mockUsers = [
        {
          _id: "507f1f77bcf86cd799439011",
          avatarPublicId: "chat_avatars/user-01-avatar",
          coverImagePublicId: "cover_images/user-01-cover",
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockUsers),
      };
      User.find.mockReturnValue(mockQuery);
      User.deleteMany.mockResolvedValue({ deletedCount: 1 });

      await processUnverifiedZombieAccounts(500, 20);

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_avatars/user-01-avatar",
        resourceType: "image",
      });
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "cover_images/user-01-cover",
        resourceType: "image",
      });
      // Legacy DELETE_AVATAR must NOT be called
      expect(mediaQueue.add).not.toHaveBeenCalledWith(JOBS.DELETE_AVATAR, expect.anything());
    });

    it("should extract public IDs from legacy URLs and enqueue JOBS.DELETE_MEDIA", async () => {
      const mockUsers = [
        {
          _id: "507f1f77bcf86cd799439022",
          avatar: "https://res.cloudinary.com/demo/image/upload/v1/chat_avatars/legacy-avatar-22.jpg",
          coverImage: "https://res.cloudinary.com/demo/image/upload/v1/cover_images/legacy-cover-22.png",
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockUsers),
      };
      User.find.mockReturnValue(mockQuery);
      User.deleteMany.mockResolvedValue({ deletedCount: 1 });

      await processUnverifiedZombieAccounts(500, 20);

      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "chat_avatars/legacy-avatar-22",
        resourceType: "image",
      });
      expect(mediaQueue.add).toHaveBeenCalledWith(JOBS.DELETE_MEDIA, {
        publicId: "cover_images/legacy-cover-22",
        resourceType: "image",
      });
      expect(mediaQueue.add).not.toHaveBeenCalledWith(JOBS.DELETE_AVATAR, expect.anything());
    });

    it("should safely skip users with no avatar or cover without queueing jobs", async () => {
      const mockUsers = [
        {
          _id: "507f1f77bcf86cd799439033",
          avatar: null,
          coverImage: null,
          avatarPublicId: null,
          coverImagePublicId: null,
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockUsers),
      };
      User.find.mockReturnValue(mockQuery);
      User.deleteMany.mockResolvedValue({ deletedCount: 1 });

      await processUnverifiedZombieAccounts(500, 20);

      expect(mediaQueue.add).not.toHaveBeenCalled();
      expect(User.deleteMany).toHaveBeenCalledTimes(1);
    });

    it("should continue cascade DB deletion even if mediaQueue.add rejects", async () => {
      const mockUsers = [
        {
          _id: "507f1f77bcf86cd799439044",
          avatarPublicId: "chat_avatars/failing-avatar",
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockUsers),
      };
      User.find.mockReturnValue(mockQuery);
      mediaQueue.add.mockRejectedValue(new Error("Redis connection dropped"));
      User.deleteMany.mockResolvedValue({ deletedCount: 1 });

      const result = await processUnverifiedZombieAccounts(500, 20);

      expect(User.deleteMany).toHaveBeenCalledWith({ _id: { $in: ["507f1f77bcf86cd799439044"] } });
      expect(result.purgedCount).toBe(1);
    });
  });
});
