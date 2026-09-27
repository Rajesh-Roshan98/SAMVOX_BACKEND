const mongoose = require("mongoose");
const chatRooms = require("../../src/socket/rooms/chatRooms");
const groupRooms = require("../../src/socket/rooms/groupRooms");
const ChatRepository = require("../../src/repositories/chatRepository");
const GroupRepository = require("../../src/repositories/groupRepository");
const messageHandler = require("../../src/socket/handlers/messageHandler");
const groupHandler = require("../../src/socket/handlers/groupHandler");
const { SOCKET_EVENTS, ROLES } = require("../../src/constants");

jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/repositories/groupRepository");

describe("SEC-SOCKET-001: Socket.IO Room-Join Authorization & BOLA Prevention", () => {
  let mockSocket;
  let mockIo;
  const authorizedUserId = new mongoose.Types.ObjectId().toString();
  const unauthorizedUserId = new mongoose.Types.ObjectId().toString();
  const validChatId = new mongoose.Types.ObjectId().toString();
  const validGroupId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    jest.clearAllMocks();

    mockSocket = {
      id: "socket-test-1",
      userId: authorizedUserId,
      user: {
        _id: authorizedUserId,
        userId: authorizedUserId,
      },
      rooms: new Set(),
      join: jest.fn(function (room) {
        this.rooms.add(room);
      }),
      leave: jest.fn(function (room) {
        this.rooms.delete(room);
      }),
      emit: jest.fn(),
      on: jest.fn(),
    };

    mockIo = {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };
  });

  describe("1. chatRooms.joinChat Direct & Unified Chat Authorization", () => {
    it("should allow an authorized participant to join the chat room", async () => {
      ChatRepository.findChatById.mockResolvedValue({
        _id: validChatId,
        participants: [
          { userId: authorizedUserId, role: ROLES.GROUP.MEMBER },
          { userId: new mongoose.Types.ObjectId().toString(), role: ROLES.GROUP.MEMBER },
        ],
      });

      const result = await chatRooms.joinChat(mockSocket, validChatId);

      expect(result).toBe(true);
      expect(mockSocket.join).toHaveBeenCalledWith(validChatId);
      expect(mockSocket.rooms.has(validChatId)).toBe(true);
      expect(mockSocket.emit).not.toHaveBeenCalledWith("chat_error", expect.anything());
    });

    it("should BLOCK an unauthorized user (BOLA) from joining the chat room", async () => {
      mockSocket.userId = unauthorizedUserId;
      mockSocket.user.userId = unauthorizedUserId;

      ChatRepository.findChatById.mockResolvedValue({
        _id: validChatId,
        participants: [
          { userId: authorizedUserId, role: ROLES.GROUP.MEMBER },
        ],
      });

      const result = await chatRooms.joinChat(mockSocket, validChatId);

      expect(result).toBe(false);
      expect(mockSocket.join).not.toHaveBeenCalled();
      expect(mockSocket.rooms.has(validChatId)).toBe(false);
      expect(mockSocket.emit).toHaveBeenCalledWith("chat_error", {
        message: "Unauthorized to join this chat room",
        code: "CHAT_006",
      });
    });

    it("should reject join when chat does not exist", async () => {
      ChatRepository.findChatById.mockResolvedValue(null);

      const result = await chatRooms.joinChat(mockSocket, validChatId);

      expect(result).toBe(false);
      expect(mockSocket.join).not.toHaveBeenCalled();
      expect(mockSocket.emit).toHaveBeenCalledWith("chat_error", {
        message: "Chat not found or access denied",
        code: "CHAT_006",
      });
    });

    it("should reject invalid chatId format without querying DB", async () => {
      const result = await chatRooms.joinChat(mockSocket, "invalid-id-format");

      expect(result).toBe(false);
      expect(ChatRepository.findChatById).not.toHaveBeenCalled();
      expect(mockSocket.join).not.toHaveBeenCalled();
    });

    it("should reject unauthenticated socket", async () => {
      mockSocket.userId = null;
      mockSocket.user = null;

      const result = await chatRooms.joinChat(mockSocket, validChatId);

      expect(result).toBe(false);
      expect(ChatRepository.findChatById).not.toHaveBeenCalled();
      expect(mockSocket.join).not.toHaveBeenCalled();
    });

    it("should not call socket.join twice if already in room", async () => {
      ChatRepository.findChatById.mockResolvedValue({
        _id: validChatId,
        participants: [{ userId: authorizedUserId }],
      });

      mockSocket.rooms.add(validChatId);

      const result = await chatRooms.joinChat(mockSocket, validChatId);

      expect(result).toBe(true);
      expect(mockSocket.join).not.toHaveBeenCalled();
    });
  });

  describe("2. groupRooms.joinGroup Group Authorization", () => {
    it("should allow a valid group member to join the group room", async () => {
      GroupRepository.findById.mockResolvedValue({
        _id: validGroupId,
        creator: new mongoose.Types.ObjectId().toString(),
        admins: [],
        members: [{ user: authorizedUserId, role: ROLES.GROUP.MEMBER }],
      });

      const result = await groupRooms.joinGroup(mockSocket, validGroupId);

      expect(result).toBe(true);
      expect(mockSocket.join).toHaveBeenCalledWith(validGroupId);
      expect(mockSocket.rooms.has(validGroupId)).toBe(true);
      expect(mockSocket.emit).not.toHaveBeenCalledWith("group_error", expect.anything());
    });

    it("should allow group creator or admin to join the group room", async () => {
      GroupRepository.findById.mockResolvedValue({
        _id: validGroupId,
        creator: authorizedUserId,
        admins: [],
        members: [],
      });

      const result = await groupRooms.joinGroup(mockSocket, validGroupId);

      expect(result).toBe(true);
      expect(mockSocket.join).toHaveBeenCalledWith(validGroupId);
    });

    it("should BLOCK an unauthorized user (BOLA) from joining the group room", async () => {
      mockSocket.userId = unauthorizedUserId;
      mockSocket.user.userId = unauthorizedUserId;

      GroupRepository.findById.mockResolvedValue({
        _id: validGroupId,
        creator: authorizedUserId,
        admins: [],
        members: [{ user: authorizedUserId, role: ROLES.GROUP.MEMBER }],
      });

      const result = await groupRooms.joinGroup(mockSocket, validGroupId);

      expect(result).toBe(false);
      expect(mockSocket.join).not.toHaveBeenCalled();
      expect(mockSocket.rooms.has(validGroupId)).toBe(false);
      expect(mockSocket.emit).toHaveBeenCalledWith("group_error", {
        message: "Unauthorized to join this group room",
        code: "GROUP_002",
      });
    });

    it("should reject join when group does not exist", async () => {
      GroupRepository.findById.mockResolvedValue(null);

      const result = await groupRooms.joinGroup(mockSocket, validGroupId);

      expect(result).toBe(false);
      expect(mockSocket.join).not.toHaveBeenCalled();
      expect(mockSocket.emit).toHaveBeenCalledWith("group_error", {
        message: "Group not found or access denied",
        code: "GROUP_001",
      });
    });

    it("should reject invalid groupId format without querying DB", async () => {
      const result = await groupRooms.joinGroup(mockSocket, "not-an-objectid");

      expect(result).toBe(false);
      expect(GroupRepository.findById).not.toHaveBeenCalled();
      expect(mockSocket.join).not.toHaveBeenCalled();
    });
  });

  describe("3. Handler Events Integration", () => {
    it("messageHandler JOIN_ACTIVE_CHATS routes through authorized joinChat", async () => {
      const eventHandlers = {};
      mockSocket.on = jest.fn((event, handler) => {
        eventHandlers[event] = handler;
      });

      messageHandler(mockIo, mockSocket);

      ChatRepository.findChatById.mockResolvedValue({
        _id: validChatId,
        participants: [{ userId: authorizedUserId }],
      });

      const joinActiveChatsHandler = eventHandlers[SOCKET_EVENTS.JOIN_ACTIVE_CHATS];
      expect(joinActiveChatsHandler).toBeDefined();

      await joinActiveChatsHandler([validChatId], []);

      expect(mockSocket.join).toHaveBeenCalledWith(validChatId);
    });

    it("groupHandler JOIN_ROOM routes through authorized joinGroup", async () => {
      const eventHandlers = {};
      mockSocket.on = jest.fn((event, handler) => {
        eventHandlers[event] = handler;
      });

      groupHandler(mockIo, mockSocket);

      GroupRepository.findById.mockResolvedValue({
        _id: validGroupId,
        creator: authorizedUserId,
        admins: [],
        members: [],
      });

      const joinRoomHandler = eventHandlers[SOCKET_EVENTS.JOIN_ROOM];
      expect(joinRoomHandler).toBeDefined();

      await joinRoomHandler(validGroupId);

      expect(mockSocket.join).toHaveBeenCalledWith(validGroupId);
    });
  });
});
