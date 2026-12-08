jest.mock("../../src/config/envConfig", () => ({
  ...jest.requireActual("../../src/config/envConfig"),
  redisEnabled: false,
}));

const cloudinary = require("../../src/config/cloudinaryConfig");
const CloudinaryService = require("../../src/services/cloudinaryService");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS } = require("../../src/constants");
const ApiError = require("../../src/utils/ApiError");

// Mock cloudinary configuration
jest.mock("../../src/config/cloudinaryConfig", () => ({
  uploader: {
    destroy: jest.fn(),
  },
  api: {
    delete_resources: jest.fn(),
  },
}));

describe("Phase 2: Media Storage & Queue Core Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. CloudinaryService.deleteMedia()", () => {
    it("should delete an image with correct publicId, resource_type, and invalidate: true", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const res = await CloudinaryService.deleteMedia({
        publicId: "chat_attachments/img-123",
        resourceType: "image",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_attachments/img-123",
        { resource_type: "image", invalidate: true }
      );
      expect(res).toEqual({
        success: true,
        result: "ok",
        publicId: "chat_attachments/img-123",
        resourceType: "image",
      });
    });

    it("should delete a video with resource_type 'video'", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const res = await CloudinaryService.deleteMedia({
        publicId: "chat_voice_notes/audio-456",
        resourceType: "video",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_voice_notes/audio-456",
        { resource_type: "video", invalidate: true }
      );
      expect(res.success).toBe(true);
      expect(res.resourceType).toBe("video");
    });

    it("should delete a raw document with resource_type 'raw'", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const res = await CloudinaryService.deleteMedia({
        publicId: "chat_documents/doc-789",
        resourceType: "raw",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_documents/doc-789",
        { resource_type: "raw", invalidate: true }
      );
      expect(res.success).toBe(true);
      expect(res.resourceType).toBe("raw");
    });

    it("should default resourceType to 'image' when not specified", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const res = await CloudinaryService.deleteMedia({
        publicId: "avatars/user-001",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "avatars/user-001",
        { resource_type: "image", invalidate: true }
      );
      expect(res.resourceType).toBe("image");
    });

    it("should treat 'not found' as successful/idempotent", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "not found" });

      const res = await CloudinaryService.deleteMedia({
        publicId: "chat_attachments/already-deleted",
        resourceType: "image",
      });

      expect(res).toEqual({
        success: true,
        result: "not found",
        publicId: "chat_attachments/already-deleted",
        resourceType: "image",
      });
    });

    it("should throw an error when Cloudinary returns an unexpected result", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "error" });

      await expect(
        CloudinaryService.deleteMedia({
          publicId: "chat_attachments/failed-id",
          resourceType: "image",
        })
      ).rejects.toThrow(/Cloudinary deletion returned unexpected result/);
    });

    it("should propagate unexpected Cloudinary SDK/API exceptions", async () => {
      cloudinary.uploader.destroy.mockRejectedValueOnce(
        new Error("Network timeout")
      );

      await expect(
        CloudinaryService.deleteMedia({
          publicId: "chat_attachments/img-123",
          resourceType: "image",
        })
      ).rejects.toThrow("Network timeout");
    });

    it("should reject missing or empty publicId with ApiError", async () => {
      await expect(
        CloudinaryService.deleteMedia({ publicId: "", resourceType: "image" })
      ).rejects.toThrow(ApiError);

      await expect(
        CloudinaryService.deleteMedia({ resourceType: "image" })
      ).rejects.toThrow(/Valid publicId/);
    });

    it("should reject invalid resourceType with ApiError without converting to image", async () => {
      await expect(
        CloudinaryService.deleteMedia({
          publicId: "chat_attachments/img-123",
          resourceType: "audio", // Cloudinary uses "video" for audio; "audio" is invalid
        })
      ).rejects.toThrow(/Invalid resourceType/);
    });
  });

  describe("2. CloudinaryService.deleteBulkMedia()", () => {
    it("should handle empty or missing array safely without calling Cloudinary", async () => {
      const res1 = await CloudinaryService.deleteBulkMedia([]);
      expect(res1).toEqual({
        success: true,
        totalRequested: 0,
        deletedCount: 0,
        details: {},
      });

      const res2 = await CloudinaryService.deleteBulkMedia(null);
      expect(res2.deletedCount).toBe(0);

      expect(cloudinary.api.delete_resources).not.toHaveBeenCalled();
    });

    it("should group media files by resourceType and call delete_resources per type", async () => {
      cloudinary.api.delete_resources
        .mockResolvedValueOnce({
          deleted: {
            "img/001": "deleted",
            "img/002": "deleted",
          },
        })
        .mockResolvedValueOnce({
          deleted: {
            "vid/001": "deleted",
          },
        })
        .mockResolvedValueOnce({
          deleted: {
            "raw/001": "deleted",
          },
        });

      const files = [
        { publicId: "img/001", resourceType: "image" },
        { publicId: "img/002", resourceType: "image" },
        { publicId: "vid/001", resourceType: "video" },
        { publicId: "raw/001", resourceType: "raw" },
      ];

      const res = await CloudinaryService.deleteBulkMedia(files);

      expect(cloudinary.api.delete_resources).toHaveBeenCalledTimes(3);
      expect(cloudinary.api.delete_resources).toHaveBeenCalledWith(
        ["img/001", "img/002"],
        { resource_type: "image", invalidate: true }
      );
      expect(cloudinary.api.delete_resources).toHaveBeenCalledWith(
        ["vid/001"],
        { resource_type: "video", invalidate: true }
      );
      expect(cloudinary.api.delete_resources).toHaveBeenCalledWith(
        ["raw/001"],
        { resource_type: "raw", invalidate: true }
      );

      expect(res.success).toBe(true);
      expect(res.totalRequested).toBe(4);
      expect(res.deletedCount).toBe(4);
      expect(res.details).toEqual({
        "img/001": "deleted",
        "img/002": "deleted",
        "vid/001": "deleted",
        "raw/001": "deleted",
      });
    });

    it("should treat 'not_found' in bulk deletion as successful/idempotent", async () => {
      cloudinary.api.delete_resources.mockResolvedValueOnce({
        deleted: {
          "img/001": "deleted",
          "img/002": "not_found",
        },
      });

      const files = [
        { publicId: "img/001", resourceType: "image" },
        { publicId: "img/002", resourceType: "image" },
      ];

      const res = await CloudinaryService.deleteBulkMedia(files);

      expect(res.success).toBe(true);
      expect(res.totalRequested).toBe(2);
      expect(res.deletedCount).toBe(2);
      expect(res.details["img/002"]).toBe("not_found");
    });

    it("should throw an error if Cloudinary returns an unexpected deletion status in bulk", async () => {
      cloudinary.api.delete_resources.mockResolvedValueOnce({
        deleted: {
          "img/001": "unauthorized",
        },
      });

      await expect(
        CloudinaryService.deleteBulkMedia([
          { publicId: "img/001", resourceType: "image" },
        ])
      ).rejects.toThrow(/Bulk deletion failed for asset img\/001 with status: unauthorized/);
    });

    it("should propagate unexpected Cloudinary bulk API errors", async () => {
      cloudinary.api.delete_resources.mockRejectedValueOnce(
        new Error("Rate limit exceeded")
      );

      await expect(
        CloudinaryService.deleteBulkMedia([
          { publicId: "img/001", resourceType: "image" },
        ])
      ).rejects.toThrow("Rate limit exceeded");
    });

    it("should reject non-array input with ApiError", async () => {
      await expect(
        CloudinaryService.deleteBulkMedia("invalid-input")
      ).rejects.toThrow(ApiError);
    });

    it("should reject invalid media entry in bulk list with ApiError", async () => {
      await expect(
        CloudinaryService.deleteBulkMedia([
          { publicId: "valid/img", resourceType: "image" },
          { publicId: "", resourceType: "image" },
        ])
      ).rejects.toThrow(/valid publicId is required/);

      await expect(
        CloudinaryService.deleteBulkMedia([
          { publicId: "valid/img", resourceType: "unsupported" },
        ])
      ).rejects.toThrow(/Invalid resourceType/);
    });
  });

  describe("3. CloudinaryService.deleteFile() Backward Compatibility", () => {
    it("should extract publicId and folder from full Cloudinary URL and delegate", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const url =
        "https://res.cloudinary.com/test-cloud/image/upload/v1234567890/chat_attachments/test-image.jpg";
      const res = await CloudinaryService.deleteFile(url);

      expect(res).toBe(true);
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_attachments/test-image",
        { resource_type: "image", invalidate: true }
      );
    });

    it("should correctly handle document folder URLs with resource_type 'raw'", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const url =
        "https://res.cloudinary.com/test-cloud/raw/upload/v1234567890/chat_documents/sample.pdf";
      const res = await CloudinaryService.deleteFile(url);

      expect(res).toBe(true);
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_documents/sample",
        { resource_type: "raw", invalidate: true }
      );
    });

    it("should return false on empty url without throwing", async () => {
      const res = await CloudinaryService.deleteFile("");
      expect(res).toBe(false);
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
    });
  });

  describe("4. mediaQueue Integration", () => {
    it("should handle JOBS.DELETE_MEDIA and call CloudinaryService.deleteMedia", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      const payload = {
        publicId: "chat_attachments/msg-media-100",
        resourceType: "image",
      };

      const result = await mediaQueue.add(JOBS.DELETE_MEDIA, payload);

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "chat_attachments/msg-media-100",
        { resource_type: "image", invalidate: true }
      );
      expect(result.success).toBe(true);
    });

    it("should handle JOBS.DELETE_BULK_MEDIA and call CloudinaryService.deleteBulkMedia", async () => {
      cloudinary.api.delete_resources.mockResolvedValueOnce({
        deleted: {
          "chat_attachments/item-1": "deleted",
          "chat_attachments/item-2": "deleted",
        },
      });

      const payload = {
        files: [
          { publicId: "chat_attachments/item-1", resourceType: "image" },
          { publicId: "chat_attachments/item-2", resourceType: "image" },
        ],
      };

      const result = await mediaQueue.add(JOBS.DELETE_BULK_MEDIA, payload);

      expect(cloudinary.api.delete_resources).toHaveBeenCalledWith(
        ["chat_attachments/item-1", "chat_attachments/item-2"],
        { resource_type: "image", invalidate: true }
      );
      expect(result.success).toBe(true);
      expect(result.deletedCount).toBe(2);
    });

    it("should propagate errors from Cloudinary through mediaQueue for retryability", async () => {
      cloudinary.uploader.destroy.mockRejectedValueOnce(
        new Error("Connection refused by Cloudinary")
      );

      await expect(
        mediaQueue.add(JOBS.DELETE_MEDIA, {
          publicId: "chat_attachments/retry-test",
          resourceType: "image",
        })
      ).rejects.toThrow("Connection refused by Cloudinary");
    });

    it("should preserve backward compatibility for legacy DELETE_AVATAR job", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      await mediaQueue.add(JOBS.DELETE_AVATAR, {
        publicId: "avatars/user-avatar-old",
        resourceType: "image",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "avatars/user-avatar-old",
        { resource_type: "image", invalidate: true }
      );
    });

    it("should preserve backward compatibility for legacy DELETE_GROUP_AVATAR job", async () => {
      cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });

      await mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, {
        publicId: "group_avatars/group-avatar-old",
        resourceType: "image",
      });

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        "group_avatars/group-avatar-old",
        { resource_type: "image", invalidate: true }
      );
    });
  });
});
