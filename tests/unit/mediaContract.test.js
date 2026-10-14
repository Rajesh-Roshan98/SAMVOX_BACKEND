const mongoose = require("mongoose");
const Message = require("../../src/models/Message");
const User = require("../../src/models/User");
const Group = require("../../src/models/Group");
const UploadDTO = require("../../src/dto/upload.dto");
const UploadMapper = require("../../src/mappers/uploadMapper");
const messageValidation = require("../../src/validations/messageValidation");

describe("Phase 1: Media Contract & Data Model Tests", () => {
  const dummyObjectId = new mongoose.Types.ObjectId();

  describe("1. Message Model Schema", () => {
    test("validates message with single image mediaDetails containing publicId and resourceType", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "image",
        mediaUrl: "https://res.cloudinary.com/demo/image/upload/chat_attachments/media-123.jpg",
        mediaDetails: {
          publicId: "chat_attachments/media-123",
          resourceType: "image",
          fileName: "photo.jpg",
          mimeType: "image/jpeg",
          size: 102400
        }
      });
      const err = msg.validateSync();
      expect(err).toBeUndefined();
      expect(msg.mediaDetails.publicId).toBe("chat_attachments/media-123");
      expect(msg.mediaDetails.resourceType).toBe("image");
    });

    test("validates message with video mediaDetails", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "video",
        mediaUrl: "https://res.cloudinary.com/demo/video/upload/chat_attachments/media-video-123.mp4",
        mediaDetails: {
          publicId: "chat_attachments/media-video-123",
          resourceType: "video",
          fileName: "clip.mp4",
          mimeType: "video/mp4",
          size: 5120000,
          duration: 30
        }
      });
      const err = msg.validateSync();
      expect(err).toBeUndefined();
      expect(msg.mediaDetails.resourceType).toBe("video");
      expect(msg.mediaDetails.duration).toBe(30);
    });

    test("validates message with raw document mediaDetails", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "file",
        mediaUrl: "https://res.cloudinary.com/demo/raw/upload/chat_documents/doc-123.pdf",
        mediaDetails: {
          publicId: "chat_documents/doc-123",
          resourceType: "raw",
          fileName: "report.pdf",
          mimeType: "application/pdf",
          size: 204800
        }
      });
      const err = msg.validateSync();
      expect(err).toBeUndefined();
      expect(msg.mediaDetails.resourceType).toBe("raw");
    });

    test("validates message with multiple attachments containing publicId and resourceType", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "image",
        attachments: [
          {
            url: "https://res.cloudinary.com/demo/image/upload/chat_attachments/img-1.jpg",
            publicId: "chat_attachments/img-1",
            resourceType: "image",
            fileName: "img1.jpg",
            mimeType: "image/jpeg",
            size: 102400
          },
          {
            url: "https://res.cloudinary.com/demo/raw/upload/chat_attachments/doc-1.zip",
            publicId: "chat_attachments/doc-1",
            resourceType: "raw",
            fileName: "doc1.zip",
            mimeType: "application/zip",
            size: 500000
          }
        ]
      });
      const err = msg.validateSync();
      expect(err).toBeUndefined();
      expect(msg.attachments).toHaveLength(2);
      expect(msg.attachments[0].publicId).toBe("chat_attachments/img-1");
      expect(msg.attachments[1].resourceType).toBe("raw");
    });

    test("rejects invalid resourceType in mediaDetails", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "image",
        mediaDetails: {
          publicId: "chat_attachments/media-123",
          resourceType: "invalid_type",
          fileName: "photo.jpg"
        }
      });
      const err = msg.validateSync();
      expect(err).toBeDefined();
      expect(err.errors["mediaDetails.resourceType"]).toBeDefined();
    });

    test("rejects invalid resourceType in attachments", () => {
      const msg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        attachments: [
          {
            url: "https://res.cloudinary.com/demo/image/upload/img.jpg",
            publicId: "chat_attachments/img-1",
            resourceType: "unsupported",
            fileName: "img.jpg",
            mimeType: "image/jpeg",
            size: 100
          }
        ]
      });
      const err = msg.validateSync();
      expect(err).toBeDefined();
      expect(err.errors["attachments.0.resourceType"]).toBeDefined();
    });

    test("backward compatibility: allows message without publicId/resourceType", () => {
      const legacyMsg = new Message({
        targetId: dummyObjectId,
        targetModel: "Chat",
        sender: dummyObjectId,
        type: "text",
        content: "Hello legacy message",
        mediaUrl: "https://res.cloudinary.com/demo/image/upload/old-img.jpg",
        mediaDetails: {
          fileName: "old-img.jpg",
          mimeType: "image/jpeg",
          size: 50000
        }
      });
      const err = legacyMsg.validateSync();
      expect(err).toBeUndefined();
      expect(legacyMsg.mediaDetails.publicId).toBeUndefined();
    });
  });

  describe("2. User Model Media Identifiers", () => {
    test("supports avatar, avatarPublicId, coverImage, and coverImagePublicId", () => {
      const user = new User({
        name: "John Doe",
        username: "johndoe",
        email: "john@example.com",
        password: "password123!",
        avatar: "https://res.cloudinary.com/demo/image/upload/chat_avatars/user-123.jpg",
        avatarPublicId: "chat_avatars/user-123",
        coverImage: "https://res.cloudinary.com/demo/image/upload/chat_covers/cover-123.jpg",
        coverImagePublicId: "chat_covers/cover-123"
      });
      const err = user.validateSync();
      expect(err).toBeUndefined();
      expect(user.avatarPublicId).toBe("chat_avatars/user-123");
      expect(user.coverImagePublicId).toBe("chat_covers/cover-123");
    });

    test("backward compatibility: defaults public IDs to empty string", () => {
      const user = new User({
        name: "Jane Doe",
        username: "janedoe",
        email: "jane@example.com",
        password: "password123!"
      });
      expect(user.avatarPublicId).toBe("");
      expect(user.coverImagePublicId).toBe("");
    });
  });

  describe("3. Group Model Media Identifier", () => {
    test("retains avatar and avatarPublicId fields", () => {
      const group = new Group({
        name: "Test Group",
        creator: dummyObjectId,
        avatar: "https://res.cloudinary.com/demo/image/upload/group_avatars/group-123.jpg",
        avatarPublicId: "group_avatars/group-123"
      });
      const err = group.validateSync();
      expect(err).toBeUndefined();
      expect(group.avatarPublicId).toBe("group_avatars/group-123");
    });
  });

  describe("4. UploadDTO", () => {
    test("extracts image resourceType and publicId from multer file", () => {
      const mockFile = {
        path: "https://res.cloudinary.com/demo/image/upload/chat_attachments/media-img.jpg",
        filename: "chat_attachments/media-img",
        originalname: "photo.jpg",
        mimetype: "image/jpeg",
        size: 102400
      };
      const dto = UploadDTO.toMediaAttachment(mockFile);
      expect(dto.url).toBe(mockFile.path);
      expect(dto.publicId).toBe("chat_attachments/media-img");
      expect(dto.resourceType).toBe("image");
      expect(dto.fileName).toBe("photo.jpg");
    });

    test("extracts video resourceType for audio/voice files", () => {
      const mockAudio = {
        path: "https://res.cloudinary.com/demo/video/upload/chat_voice_notes/voice-123.mp3",
        filename: "chat_voice_notes/voice-123",
        originalname: "voice.mp3",
        mimetype: "audio/mpeg",
        size: 50000
      };
      const dto = UploadDTO.toMediaAttachment(mockAudio, { duration: 15 });
      expect(dto.resourceType).toBe("video");
      expect(dto.duration).toBe(15);
    });

    test("extracts raw resourceType for PDF/documents", () => {
      const mockDoc = {
        path: "https://res.cloudinary.com/demo/raw/upload/chat_documents/doc-123.pdf",
        filename: "chat_documents/doc-123",
        originalname: "manual.pdf",
        mimetype: "application/pdf",
        size: 300000
      };
      const dto = UploadDTO.toMediaAttachment(mockDoc);
      expect(dto.resourceType).toBe("raw");
    });
  });

  describe("5. UploadMapper", () => {
    test("preserves publicId and resourceType in upload response", () => {
      const dto = {
        url: "https://res.cloudinary.com/demo/image/upload/media.jpg",
        publicId: "chat_attachments/media-xyz",
        resourceType: "image",
        fileName: "media.jpg",
        mimeType: "image/jpeg",
        size: 1024,
        duration: 0
      };
      const response = UploadMapper.toUploadResponse(dto);
      expect(response).toEqual({
        url: "https://res.cloudinary.com/demo/image/upload/media.jpg",
        publicId: "chat_attachments/media-xyz",
        resourceType: "image",
        fileName: "media.jpg",
        mimeType: "image/jpeg",
        size: 1024,
        duration: 0
      });
    });
  });

  describe("6. Message Validation (Joi)", () => {
    test("accepts valid message with mediaDetails publicId and resourceType", () => {
      const payload = {
        targetId: dummyObjectId.toString(),
        targetModel: "Chat",
        type: "image",
        mediaUrl: "https://res.cloudinary.com/demo/image/upload/img.jpg",
        mediaDetails: {
          publicId: "chat_attachments/img-123",
          resourceType: "image",
          fileName: "photo.jpg",
          mimeType: "image/jpeg",
          size: 102400
        }
      };
      const { error, value } = messageValidation.sendMessageSchema.validate(payload);
      expect(error).toBeUndefined();
      expect(value.mediaDetails.publicId).toBe("chat_attachments/img-123");
      expect(value.mediaDetails.resourceType).toBe("image");
    });

    test("accepts valid message with attachments array", () => {
      const payload = {
        targetId: dummyObjectId.toString(),
        targetModel: "Chat",
        type: "image",
        attachments: [
          {
            url: "https://res.cloudinary.com/demo/image/upload/img.jpg",
            publicId: "chat_attachments/bulk-1",
            resourceType: "image",
            fileName: "bulk-1.jpg",
            mimeType: "image/jpeg",
            size: 200000
          }
        ]
      };
      const { error, value } = messageValidation.sendMessageSchema.validate(payload);
      expect(error).toBeUndefined();
      expect(value.attachments[0].publicId).toBe("chat_attachments/bulk-1");
      expect(value.attachments[0].resourceType).toBe("image");
    });

    test("rejects message with invalid resourceType in mediaDetails", () => {
      const payload = {
        targetId: dummyObjectId.toString(),
        targetModel: "Chat",
        type: "image",
        mediaDetails: {
          publicId: "chat_attachments/img-123",
          resourceType: "executable",
          fileName: "danger.exe"
        }
      };
      const { error } = messageValidation.sendMessageSchema.validate(payload);
      expect(error).toBeDefined();
      expect(error.details[0].message).toContain('"mediaDetails.resourceType" must be one of [image, video, raw]');
    });

    test("backward compatibility: allows message payload without publicId/resourceType", () => {
      const payload = {
        targetId: dummyObjectId.toString(),
        targetModel: "Chat",
        type: "text",
        content: "Legacy message"
      };
      const { error } = messageValidation.sendMessageSchema.validate(payload);
      expect(error).toBeUndefined();
    });
  });
});
