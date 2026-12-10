jest.mock("../../src/repositories/groupRepository", () => ({
  findById: jest.fn(),
  findByInviteCode: jest.fn(),
  updateGroup: jest.fn(),
  atomicJoinViaInvite: jest.fn(),
  atomicAddJoinRequest: jest.fn(),
}));

jest.mock("../../src/repositories/userRepository", () => ({
  findById: jest.fn(),
}));

jest.mock("../../src/services/cacheService", () => ({
  invalidateGroupDetailsCache: jest.fn().mockResolvedValue(true),
  invalidateGroupMembersCache: jest.fn().mockResolvedValue(true),
  invalidateUserGroupsCache: jest.fn().mockResolvedValue(true),
}));

jest.mock("../../src/services/notificationService", () => ({
  triggerGroupNotification: jest.fn().mockResolvedValue(true),
}));

jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
}));

const GroupRepository = require("../../src/repositories/groupRepository");
const UserRepository = require("../../src/repositories/userRepository");
const CacheService = require("../../src/services/cacheService");
const NotificationService = require("../../src/services/notificationService");
const eventBus = require("../../src/events/eventBus");
const GroupService = require("../../src/services/groupService");
const { ERROR_CODES, EVENT_CONSTANTS, ROLES } = require("../../src/constants");

describe("Enterprise Group Invite Lifecycle & Concurrency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    UserRepository.findById.mockResolvedValue({ _id: "user-2", name: "User Two", isDeleted: false, isSuspended: false });
  });

  const makeAdminGroup = (overrides = {}) => ({
    _id: "group-1",
    name: "SAMVOX Team",
    description: "Core discussion",
    creator: "admin-1",
    admins: ["admin-1"],
    members: [{ user: "admin-1", role: ROLES.GROUP.CREATOR }],
    maxMembers: 50,
    isPublic: true,
    allowMemberAdd: true,
    isArchived: false,
    isDeleted: false,
    inviteVersion: 0,
    ...overrides,
  });

  it("rejects invite generation by unauthorized regular member", async () => {
    GroupRepository.findById.mockResolvedValue(
      makeAdminGroup({
        allowMemberInvite: false,
        members: [
          { user: "admin-1", role: ROLES.GROUP.CREATOR },
          { user: "member-1", role: ROLES.GROUP.MEMBER },
        ],
      })
    );

    await expect(GroupService.generateInviteLink("group-1", "member-1")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_009,
    });
  });

  it("generates and resets invite links with version, metadata, cache invalidation, and events", async () => {
    GroupRepository.findById.mockResolvedValueOnce(makeAdminGroup());
    GroupRepository.updateGroup.mockImplementation(async (_id, update) => ({
      ...makeAdminGroup(),
      ...update,
    }));

    const generated = await GroupService.generateInviteLink("group-1", "admin-1", {
      expiresInHours: 24,
      maxUses: 5,
    });

    expect(generated.inviteCode).toHaveLength(16);
    expect(generated.status).toBe("ACTIVE");
    expect(generated.inviteVersion).toBe(1);
    expect(generated.remainingUses).toBe(5);
    expect(CacheService.invalidateGroupDetailsCache).toHaveBeenCalledWith("group-1");
    expect(eventBus.emit).toHaveBeenCalledWith(
      EVENT_CONSTANTS.GROUP.INVITE_GENERATED,
      expect.objectContaining({ groupId: "group-1", inviteVersion: 1 })
    );

    GroupRepository.findById.mockResolvedValueOnce(
      makeAdminGroup({ inviteCode: generated.inviteCode, inviteVersion: 1 })
    );
    const reset = await GroupService.generateInviteLink("group-1", "admin-1");
    expect(reset.isReset).toBe(true);
    expect(reset.inviteVersion).toBe(2);
    expect(eventBus.emit).toHaveBeenCalledWith(
      EVENT_CONSTANTS.GROUP.INVITE_RESET,
      expect.objectContaining({ groupId: "group-1", inviteVersion: 2 })
    );
  });

  it("revokes invite link safely without affecting members", async () => {
    GroupRepository.findById.mockResolvedValue(
      makeAdminGroup({ inviteCode: "0123456789abcdef", inviteVersion: 2 })
    );
    GroupRepository.updateGroup.mockResolvedValue({});

    const res = await GroupService.revokeInviteLink("group-1", "admin-1");
    expect(res.status).toBe("REVOKED");
    expect(res.inviteVersion).toBe(3);
    expect(CacheService.invalidateGroupDetailsCache).toHaveBeenCalledWith("group-1");
    expect(eventBus.emit).toHaveBeenCalledWith(
      EVENT_CONSTANTS.GROUP.INVITE_REVOKED,
      expect.objectContaining({ groupId: "group-1", inviteVersion: 3 })
    );
  });

  it("rejects expired, exhausted, full, duplicate-member, and blocked/suspended joins with distinct error codes", async () => {
    GroupRepository.findByInviteCode.mockResolvedValueOnce(
      makeAdminGroup({
        inviteCode: "0123456789abcdef",
        inviteCodeExpiresAt: new Date(Date.now() - 60_000),
      })
    );
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_008,
    });

    GroupRepository.findByInviteCode.mockResolvedValueOnce(
      makeAdminGroup({
        inviteCode: "0123456789abcdef",
        inviteMaxUses: 2,
        inviteUseCount: 2,
      })
    );
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_018,
    });

    GroupRepository.findByInviteCode.mockResolvedValueOnce(
      makeAdminGroup({
        inviteCode: "0123456789abcdef",
        maxMembers: 1,
      })
    );
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_002,
    });

    GroupRepository.findByInviteCode.mockResolvedValueOnce(
      makeAdminGroup({
        inviteCode: "0123456789abcdef",
        members: [{ user: "admin-1", role: ROLES.GROUP.CREATOR }, { user: "user-2", role: ROLES.GROUP.MEMBER }],
      })
    );
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_003,
    });

    UserRepository.findById.mockResolvedValueOnce({ _id: "user-2", isSuspended: true });
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_019,
    });
  });

  it("handles approval-required joins and prevents duplicate pending requests", async () => {
    const approvalGroup = makeAdminGroup({
      inviteCode: "0123456789abcdef",
      requireApprovalOnInvite: true,
    });
    GroupRepository.findByInviteCode.mockResolvedValueOnce(approvalGroup);
    GroupRepository.atomicAddJoinRequest.mockResolvedValueOnce(approvalGroup);

    const res = await GroupService.joinViaInvite("0123456789abcdef", "user-2");
    expect(res).toMatchObject({ pendingApproval: true, status: "PENDING_APPROVAL" });
    expect(NotificationService.triggerGroupNotification).toHaveBeenCalled();

    GroupRepository.findByInviteCode.mockResolvedValueOnce(
      makeAdminGroup({
        inviteCode: "0123456789abcdef",
        requireApprovalOnInvite: true,
        pendingRequests: [{ user: "user-2" }],
      })
    );
    await expect(GroupService.joinViaInvite("0123456789abcdef", "user-2")).rejects.toMatchObject({
      errorCode: ERROR_CODES.GROUP_005,
    });
  });

  it("prevents concurrent joins from exceeding inviteMaxUses via atomic update", async () => {
    const group = makeAdminGroup({
      inviteCode: "0123456789abcdef",
      inviteMaxUses: 1,
      inviteUseCount: 0,
    });

    GroupRepository.findByInviteCode.mockResolvedValue(group);
    GroupRepository.atomicJoinViaInvite
      .mockResolvedValueOnce({ ...group, inviteUseCount: 1 })
      .mockResolvedValueOnce(null);
    GroupRepository.findById.mockResolvedValue({ ...group, inviteUseCount: 1 });

    const [first, second] = await Promise.allSettled([
      GroupService.joinViaInvite("0123456789abcdef", "user-2"),
      GroupService.joinViaInvite("0123456789abcdef", "user-3"),
    ]);

    expect(first.status).toBe("fulfilled");
    expect(second.status).toBe("rejected");
    expect(second.reason.errorCode).toBe(ERROR_CODES.GROUP_018);
  });

  it("returns safe preview without leaking members or admins arrays", async () => {
    GroupRepository.findByInviteCode.mockResolvedValue(
      makeAdminGroup({ inviteCode: "0123456789abcdef", inviteMaxUses: 10, inviteUseCount: 3 })
    );

    const preview = await GroupService.getInvitePreview("0123456789abcdef", "user-2");
    expect(preview).toMatchObject({
      id: "group-1",
      name: "SAMVOX Team",
      status: "ACTIVE",
      remainingUses: 7,
      memberCount: 1,
    });
    expect(preview.members).toBeUndefined();
    expect(preview.admins).toBeUndefined();
  });
});
