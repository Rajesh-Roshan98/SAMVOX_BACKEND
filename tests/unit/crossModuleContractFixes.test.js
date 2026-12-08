const mongoose = require("mongoose");
const MessageService = require("../../src/services/messageService");
const MessageRepository = require("../../src/repositories/messageRepository");
const ChatRepository = require("../../src/repositories/chatRepository");
const GroupRepository = require("../../src/repositories/groupRepository");
const Message = require("../../src/models/Message");
const CacheService = require("../../src/services/cacheService");
const eventBus = require("../../src/events/eventBus");
const registerMessageEvents = require("../../src/events/messageEvents");
const MessageEmitters = require("../../src/socket/utils/messageEmitters");
const { notificationQueue } = require("../../src/queues/notificationQueue");
const { EVENT_CONSTANTS, SOCKET_EVENTS, JOBS } = require("../../src/constants");
const messageHandler = require("../../src/socket/handlers/messageHandler");
const seenHandler = require("../../src/socket/handlers/seenHandler");

jest.mock("../../src/models/Message", () => ({
  countDocuments: jest.fn().mockResolvedValue(0),
  updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
}));
jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/repositories/userRepository", () => ({
  findById: jest.fn().mockResolvedValue({
    _id: "507f1f77bcf86cd799439011",
    isActive: true,
    isDeleted: false,
    blockedUsers: [],
  }),
}));
jest.mock("../../src/repositories/settingsRepository", () => ({
  findByUserId: jest.fn().mockResolvedValue({
    privacy: { readReceipts: true },
  }),
}));
jest.mock("../../src/services/cacheService", () => ({
  clearChatCacheO1: jest.fn().mockResolvedValue(true),
  getChatCacheVersion: jest.fn().mockResolvedValue(1),
  getChatMessageCache: jest.fn().mockResolvedValue(null),
  setChatMessageCache: jest.fn().mockResolvedValue(true),
  checkSocketSeenLimit: jest.fn().mockResolvedValue(true),
  setSeenDebounceLock: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../src/socket/utils/messageEmitters", () => ({
  emitNewMessage: jest.fn(),
  emitMessageSeen: jest.fn(),
  emitMessageDelivered: jest.fn(),
  emitMessageDeleted: jest.fn(),
  emitMessageEdited: jest.fn(),
  emitMessageReaction: jest.fn(),
  emitMessageReactionRemoved: jest.fn(),
  emitMessageStarred: jest.fn(),
}));
jest.mock("../../src/queues/notificationQueue", () => ({
  notificationQueue: {
    add: jest.fn().mockResolvedValue(true),
  },
}));

describe("Cross-Module Contract Fixes Verification Suite", () => {
  const currentUserId = new mongoose.Types.ObjectId().toString();
  const receiverId = new mongoose.Types.ObjectId().toString();
  const mockChatId = new mongoose.Types.ObjectId().toString();
  const mockGroupId = new mongoose.Types.ObjectId().toString();
  const mockMessageId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Issue 1: MessageService.sendMessage ↔ ChatRepository.findDirectChat", () => {
    it("should call ChatRepository.findDirectChat with sender and receiver IDs and not call findChatByParticipants", async () => {
      const mockChat = {
        _id: mockChatId,
        participants: [
          { userId: currentUserId, role: "member" },
          { userId: receiverId, role: "member" },
        ],
      };

      ChatRepository.findDirectChat.mockResolvedValueOnce(mockChat);
      MessageRepository.createMessage.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: currentUserId, name: "Sender", username: "sender" },
        content: "Hello direct chat",
        createdAt: new Date(),
      });

      const result = await MessageService.sendMessage({
        sender: currentUserId,
        targetId: receiverId,
        targetModel: "Chat",
        type: "text",
        content: "Hello direct chat",
      });

      expect(ChatRepository.findDirectChat).toHaveBeenCalledWith(currentUserId, receiverId);
      expect(ChatRepository.findChatByParticipants).toBeUndefined();
      expect(result).toBeDefined();
      expect(result.content).toBe("Hello direct chat");
    });

    it("should auto-create chat with ChatDTO when findDirectChat returns null", async () => {
      ChatRepository.findDirectChat.mockResolvedValueOnce(null);
      ChatRepository.findChatById.mockResolvedValueOnce(null);
      const createdChat = {
        _id: mockChatId,
        participants: [
          { userId: currentUserId, role: "member" },
          { userId: receiverId, role: "member" },
        ],
      };
      ChatRepository.createChat.mockResolvedValueOnce(createdChat);
      MessageRepository.createMessage.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: currentUserId, name: "Sender", username: "sender" },
        content: "First message",
        createdAt: new Date(),
      });

      const result = await MessageService.sendMessage({
        sender: currentUserId,
        targetId: receiverId,
        targetModel: "Chat",
        type: "text",
        content: "First message",
      });

      expect(ChatRepository.findDirectChat).toHaveBeenCalledWith(currentUserId, receiverId);
      expect(ChatRepository.createChat).toHaveBeenCalledWith(
        expect.objectContaining({
          chatType: "direct",
          participants: expect.arrayContaining([
            expect.objectContaining({ userId: currentUserId }),
            expect.objectContaining({ userId: receiverId }),
          ]),
          metadata: expect.objectContaining({
            directChatKey: expect.any(String),
          }),
        })
      );
      expect(result).toBeDefined();
    });
  });

  describe("Issue 2: MessageService operations ↔ ChatRepository.findChatById", () => {
    const mockChat = {
      _id: mockChatId,
      participants: [{ userId: currentUserId, role: "member" }],
    };

    it("getMessages should invoke findChatById and not findById", async () => {
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);
      MessageRepository.getMessagesByTarget.mockResolvedValueOnce([]);

      await MessageService.getMessages(mockChatId, 1, 50, { _id: currentUserId });

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
      expect(ChatRepository.findById).toBeUndefined();
    });

    it("getMessageById should invoke findChatById for Chat targetModel", async () => {
      MessageRepository.getMessageById.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: currentUserId },
      });
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);

      await MessageService.getMessageById(mockMessageId, { _id: currentUserId });

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
    });

    it("markSeen should invoke findChatById for Chat targetModel", async () => {
      MessageRepository.getMessageById.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: receiverId },
      });
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);
      MessageRepository.markMessageAsSeen.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        sender: { _id: receiverId },
      });

      await MessageService.markSeen(mockMessageId, { _id: currentUserId });

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
    });

    it("markAsRead should invoke findChatById for Chat target", async () => {
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);

      await MessageService.markAsRead(mockChatId, currentUserId);

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
    });

    it("pinMessage should invoke findChatById for Chat targetModel", async () => {
      MessageRepository.getMessageById.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: currentUserId },
      });
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);
      MessageRepository.updatePinStatus.mockResolvedValueOnce({
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: currentUserId,
        pinned: true,
      });

      await MessageService.pinMessage(mockMessageId, true, { _id: currentUserId });

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
    });

    it("searchMessages should invoke findChatById for Chat targetModel", async () => {
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);
      MessageRepository.searchMessages.mockResolvedValueOnce([]);
      MessageRepository.countSearchMessages.mockResolvedValueOnce(0);

      await MessageService.searchMessages("test", mockChatId, "Chat", { _id: currentUserId });

      expect(ChatRepository.findChatById).toHaveBeenCalledWith(mockChatId);
    });
  });

  describe("Issue 3 & 4: messageEvents ↔ GroupRepository.updateLastMessage and ChatRepository.updateLastMessage", () => {
    beforeAll(() => {
      registerMessageEvents(eventBus);
    });

    it("should update ChatRepository with (chatId, messageId, senderId, timestamp) on new Chat message", async () => {
      const now = new Date();
      const message = {
        _id: mockMessageId,
        targetId: mockChatId,
        targetModel: "Chat",
        sender: { _id: currentUserId },
        createdAt: now,
      };

      ChatRepository.updateLastMessage.mockResolvedValueOnce({});

      eventBus.emit(EVENT_CONSTANTS.MESSAGE.NEW, message);

      // Allow async event handler to complete
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(ChatRepository.updateLastMessage).toHaveBeenCalledWith(
        mockChatId,
        mockMessageId,
        currentUserId,
        now
      );
      expect(MessageEmitters.emitNewMessage).toHaveBeenCalledWith(mockChatId, message);
      expect(notificationQueue.add).toHaveBeenCalledWith(
        JOBS.PUSH_DIRECT,
        expect.objectContaining({
          messageId: mockMessageId,
          targetId: mockChatId,
          targetModel: "Chat",
          senderId: currentUserId,
        })
      );
    });

    it("should update GroupRepository with (groupId, messageId, timestamp) on new Group message without throwing", async () => {
      const now = new Date();
      const message = {
        _id: mockMessageId,
        targetId: mockGroupId,
        targetModel: "Group",
        sender: currentUserId,
        createdAt: now,
      };

      GroupRepository.updateLastMessage.mockResolvedValueOnce({});

      eventBus.emit(EVENT_CONSTANTS.MESSAGE.NEW, message);

      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(GroupRepository.updateLastMessage).toHaveBeenCalledWith(
        mockGroupId,
        mockMessageId,
        now
      );
      expect(MessageEmitters.emitNewMessage).toHaveBeenCalledWith(mockGroupId, message);
      expect(notificationQueue.add).toHaveBeenCalledWith(
        JOBS.PUSH_DIRECT,
        expect.objectContaining({
          messageId: mockMessageId,
          targetId: mockGroupId,
          targetModel: "Group",
          senderId: currentUserId,
        })
      );
    });
  });

  describe("Issue 6: Socket MESSAGE_SEEN Deduplication", () => {
    it("should ensure messageHandler does NOT register a duplicate listener for MESSAGE_SEEN", () => {
      const mockSocket = {
        on: jest.fn(),
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
      };
      const mockIo = {};

      messageHandler(mockIo, mockSocket);

      const registeredEvents = mockSocket.on.mock.calls.map((call) => call[0]);
      expect(registeredEvents).not.toContain(SOCKET_EVENTS.MESSAGE_SEEN);
    });

    it("should ensure seenHandler authoritatively registers the MESSAGE_SEEN listener", () => {
      const mockSocket = {
        on: jest.fn(),
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
        user: { userId: currentUserId },
      };
      const mockIo = {};

      seenHandler(mockIo, mockSocket);

      const registeredEvents = mockSocket.on.mock.calls.map((call) => call[0]);
      expect(registeredEvents).toContain(SOCKET_EVENTS.MESSAGE_SEEN);
    });
  });

  describe("Issue 7: Search Count Alignment", () => {
    it("should call countSearchMessages using MongoDB text index semantics aligned with search query", async () => {
      const mockChat = {
        _id: mockChatId,
        participants: [{ userId: currentUserId, role: "member" }],
      };
      ChatRepository.findChatById.mockResolvedValueOnce(mockChat);
      MessageRepository.searchMessages.mockResolvedValueOnce([
        {
          _id: mockMessageId,
          targetId: mockChatId,
          targetModel: "Chat",
          sender: { _id: currentUserId, name: "User", username: "user" },
          content: "hello world",
          createdAt: new Date(),
        },
      ]);
      MessageRepository.countSearchMessages.mockResolvedValueOnce(1);

      const result = await MessageService.searchMessages("hello", mockChatId, "Chat", { _id: currentUserId });

      expect(MessageRepository.searchMessages).toHaveBeenCalledWith("hello", mockChatId, 1, 20);
      expect(MessageRepository.countSearchMessages).toHaveBeenCalledWith("hello", mockChatId);
      expect(result.totalItems).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].content).toBe("hello world");
    });
  });
});
