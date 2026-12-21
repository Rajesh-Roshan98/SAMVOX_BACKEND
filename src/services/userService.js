const UserRepository = require("../repositories/userRepository");
const SettingsRepository = require("../repositories/settingsRepository");
const UserMapper = require("../mappers/userMapper");

// 🔥 Enterprise Upgrades: Imported DTO for internal data sanitization (Skinny Controller Pattern)
const UserDTO = require("../dto/user.dto");

// 🔥 Removed cacheKeys import to respect CacheService as the Single Source of Truth
const CacheService = require("./cacheService");
const eventBus = require("../events/eventBus");
const ApiError = require("../utils/ApiError");
const logger = require("../config/loggerConfig");

const { STATUS_CODES, ERROR_CODES, APP_CONSTANTS, API_MESSAGES, EVENT_CONSTANTS } = require("../constants");

const UserService = {

  // ==========================================
  // 👈 YOUR EXISTING LOGIC (PRESERVED & ENHANCED WITH DTOs)
  // ==========================================

  searchUsers: async (searchTerm, currentUserId, page, limit) => {
    // 1. Sanitize incoming parameters using DTO
    const cleanData = UserDTO.userSearchDto({ query: searchTerm, page, limit });
    
    // 2. Fetch from DB using sanitized values
    const result = await UserRepository.searchUsers(cleanData.query, currentUserId, cleanData.page, cleanData.limit);

    // 🔥 DELETED THE REDUNDANT .filter() LOOP HERE
    // MongoDB already excluded the current user in the repository!

    // 3. Map the results directly
    const mappedUsers = UserMapper.toSearchListResponse(result.users);
    
    return {
      users: mappedUsers,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages
    };
  },

  // ==========================================
  // 🔥 Profile & Presence Methods
  // ==========================================

  getUserById: async (userId) => {
    const clean = UserDTO.userResponseDto({ userId });

    const user = await UserRepository.findById(clean.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    return UserMapper.toUserResponse(user);
  },

  getUserPublicProfile: async (userId, currentUserId = null) => {
    const clean = UserDTO.userResponseDto({ userId });
    
    const user = await UserRepository.findPublicProfile(clean.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    let stats = { mutualGroupsCount: 0, totalGroupsCount: 0, isContact: false };

    if (currentUserId && currentUserId.toString() !== clean.userId.toString()) {
      const [mutualGroupsCount, isContact] = await Promise.all([
        UserRepository.countMutualGroups(currentUserId, clean.userId),
        UserRepository.isContact(currentUserId, clean.userId),
      ]);
      stats.mutualGroupsCount = mutualGroupsCount;
      stats.isContact = isContact;
    }

    const privacySettings = await SettingsRepository.findByUserId(clean.userId);
    const privacy = privacySettings?.privacy || {};
    const sanitizedUser = { ...user };

    if (privacy.profilePhotoVisibility === "nobody") {
      sanitizedUser.avatar = "";
    }
    if (privacy.bioVisibility === "nobody") {
      sanitizedUser.bio = "";
    }

    return UserMapper.toPublicProfile(sanitizedUser, stats);
  },

  getUserPresence: async (userId) => {
    const clean = UserDTO.userResponseDto({ userId });
    
    const [user, privacySettings] = await Promise.all([
      UserRepository.findPresenceById(clean.userId),
      SettingsRepository.findByUserId(clean.userId),
    ]);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    const privacy = privacySettings?.privacy || {};
    const maskedUser = { ...user };
    if (privacy.showOnlineStatus === "nobody") {
      maskedUser.isOnline = false;
      maskedUser.presenceStatus = "offline";
    }
    if (privacy.showLastSeen === "nobody") {
      maskedUser.lastSeen = null;
    }

    return UserMapper.toPresenceResponse(maskedUser);
  },

  updateProfile: async (userId, updateData) => {
    const cleanParams = UserDTO.userResponseDto({ userId });
    
    // 1. Fetch old user FIRST to get the old avatar URL before it gets overwritten
    const oldUser = await UserRepository.findById(cleanParams.userId);
    if (!oldUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    const sanitizedData = UserDTO.userProfileDto(updateData);
    const updatedUser = await UserRepository.updateUser(cleanParams.userId, sanitizedData);

    // 🔥 Cache Invalidation (Delegated to CacheService)
    await CacheService.invalidateAllUserCaches(cleanParams.userId);

    // 2. Check if avatar or cover image changed to clean up old assets in Cloudinary
    let oldAvatarPublicId = null;
    if (sanitizedData.avatar && oldUser.avatar && sanitizedData.avatar !== oldUser.avatar) {
      oldAvatarPublicId = oldUser.avatar; 
    }

    let oldCoverImagePublicId = null;
    if (sanitizedData.coverImage && oldUser.coverImage && sanitizedData.coverImage !== oldUser.coverImage) {
      oldCoverImagePublicId = oldUser.coverImage;
    }

    eventBus.emit(EVENT_CONSTANTS.USER.PROFILE_UPDATED, {
      userId: cleanParams.userId,
      updatedData: sanitizedData,
      oldAvatarPublicId,
      oldCoverImagePublicId
    });

    return updatedUser;
  },

  updatePresence: async (userId, presenceData) => {
    const cleanParams = UserDTO.userResponseDto({ userId });
    const cleanData = UserDTO.userPresenceDto(presenceData);

    const updatedUser = await UserRepository.updatePresence(cleanParams.userId, cleanData);
    if (!updatedUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    await CacheService.invalidateUserPresenceCache(cleanParams.userId);

    // 🔥 FIX: Emit the correct ONLINE/OFFLINE internal events for worker queues & logging
    if (cleanData.isOnline === true) {
      eventBus.emit(EVENT_CONSTANTS.USER.ONLINE, { userId: cleanParams.userId, lastSeen: null });
    } else if (cleanData.isOnline === false) {
      eventBus.emit(EVENT_CONSTANTS.USER.OFFLINE, { userId: cleanParams.userId, lastSeen: cleanData.lastSeen });
    }

    eventBus.emit(EVENT_CONSTANTS.USER.PRIVACY_UPDATED, {
      userId: cleanParams.userId,
      presenceSettings: cleanData
    });

    return UserMapper.toPresenceResponse(updatedUser);
  },

  // ==========================================
  // 🔥 User Relationships & Safety
  // ==========================================

  getContacts: async (currentUserId, page, limit) => {
    const clean = UserDTO.paginationDto({ page, limit });
    const result = await UserRepository.getContacts(currentUserId, clean.page, clean.limit);
    return {
      contacts: UserMapper.toSearchListResponse(result.contacts),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  },

  addContact: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);
    if (clean.currentUserId === clean.targetUserId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Cannot add yourself as a contact.", [], ERROR_CODES.USER_003);
    }

    const [targetUser, blockedByMe, blockedMe] = await Promise.all([
      UserRepository.findById(clean.targetUserId),
      UserRepository.isUserBlocked(clean.currentUserId, clean.targetUserId),
      UserRepository.isUserBlocked(clean.targetUserId, clean.currentUserId),
    ]);

    if (!targetUser || targetUser.isDeleted || targetUser.isActive === false) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    if (blockedByMe || blockedMe) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Cannot add a blocked user to contacts.", [], ERROR_CODES.USER_005);
    }

    await UserRepository.addContact(clean.currentUserId, clean.targetUserId);
    await CacheService.invalidateAllUserCaches(clean.currentUserId);

    return { success: true, message: "Contact saved successfully.", contact: UserMapper.toSearchResult(targetUser) };
  },

  removeContact: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);
    await UserRepository.removeContact(clean.currentUserId, clean.targetUserId);
    await CacheService.invalidateAllUserCaches(clean.currentUserId);

    return { success: true, message: "Contact removed successfully." };
  },

  blockUser: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);

    if (clean.currentUserId === clean.targetUserId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.USER_003);
    }

    const isAlreadyBlocked = await UserRepository.isUserBlocked(clean.currentUserId, clean.targetUserId);
    if (isAlreadyBlocked) {
      throw new ApiError(STATUS_CODES.CONFLICT, API_MESSAGES.DEFAULT_ERROR, [], ERROR_CODES.USER_005);
    }

    await UserRepository.blockUser(clean.currentUserId, clean.targetUserId);

    await CacheService.invalidateAllUserCaches(clean.currentUserId);
    await CacheService.invalidateAllUserCaches(clean.targetUserId);

    eventBus.emit(EVENT_CONSTANTS.USER.BLOCKED, { 
      userId: clean.currentUserId, 
      targetUserId: clean.targetUserId 
    });

    return { success: true, message: API_MESSAGES.USER_BLOCKED_SUCCESS };
  },

  unblockUser: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);

    const isBlocked = await UserRepository.isUserBlocked(clean.currentUserId, clean.targetUserId);
    if (!isBlocked) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.DEFAULT_ERROR, [], ERROR_CODES.USER_006);
    }

    await UserRepository.unblockUser(clean.currentUserId, clean.targetUserId);
    
    await CacheService.invalidateAllUserCaches(clean.currentUserId);

    eventBus.emit(EVENT_CONSTANTS.USER.UNBLOCKED, { 
      userId: clean.currentUserId, 
      targetUserId: clean.targetUserId 
    });

    return { success: true, message: API_MESSAGES.USER_UNBLOCKED_SUCCESS };
  },

  muteUser: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);

    if (clean.currentUserId === clean.targetUserId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.USER_004);
    }

    await UserRepository.muteUser(clean.currentUserId, clean.targetUserId);
    await CacheService.invalidateAllUserCaches(clean.currentUserId);
    
    eventBus.emit(EVENT_CONSTANTS.USER.MUTED, { userId: clean.currentUserId, targetUserId: clean.targetUserId });
    
    return { success: true, message: API_MESSAGES.USER_MUTED_SUCCESS };
  },

  unmuteUser: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);

    await UserRepository.unmuteUser(clean.currentUserId, clean.targetUserId);
    await CacheService.invalidateAllUserCaches(clean.currentUserId);
    
    eventBus.emit(EVENT_CONSTANTS.USER.UNMUTED, { userId: clean.currentUserId, targetUserId: clean.targetUserId });
    
    return { success: true, message: API_MESSAGES.USER_UNMUTED_SUCCESS };
  },

  reportUser: async (reporterId, reportedUserId, reason, details = "") => {
    const clean = UserDTO.userRelationshipDto(reporterId, reportedUserId);

    if (clean.currentUserId === clean.targetUserId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.CANNOT_REPORT_SELF, [], ERROR_CODES.USER_003);
    }

    const targetUser = await UserRepository.findById(clean.targetUserId);
    if (!targetUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    eventBus.emit(EVENT_CONSTANTS.USER.REPORTED, {
      reporterId: clean.currentUserId,
      reportedUserId: clean.targetUserId,
      reason,
      details
    });

    return { success: true, message: API_MESSAGES.USER_REPORTED_SUCCESS };
  },

  // ==========================================
  // 🔥 Discovery & Feed
  // ==========================================

  getRecentContacts: async (userId, page, limit) => {
    const cleanParams = UserDTO.userResponseDto({ userId });
    const cleanPagination = UserDTO.paginationDto({ page, limit });

    // Enforcing limits securely through DTO
    const contacts = await UserRepository.getRecentContacts(cleanParams.userId, cleanPagination.limit);
    return UserMapper.toSearchListResponse(contacts.map(c => c.userId));
  },

  getSuggestedUsers: async (userId, page, limit) => {
    const cleanParams = UserDTO.userResponseDto({ userId });
    const cleanPagination = UserDTO.paginationDto({ page, limit });

    const suggestions = await UserRepository.getSuggestedUsers(cleanParams.userId, cleanPagination.limit);
    return UserMapper.toSearchListResponse(suggestions);
  },

  getMutualGroups: async (currentUserId, targetUserId, page, limit) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);
    const cleanPagination = UserDTO.paginationDto({ page, limit });
    return await UserRepository.getMutualGroups(
      clean.currentUserId,
      clean.targetUserId,
      cleanPagination.page,
      cleanPagination.limit
    );
  },

  // ==========================================
  // E2EE KEY MANAGEMENT (Phase 1)
  // ==========================================

  publishPublicKey: async (userId, publicKey, keyVersion = 1) => {
    const User = require("../models/User");
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { publicKey, keyVersion: keyVersion || 1 } },
      { new: true, select: "_id publicKey keyVersion" }
    );
    if (!updated) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    return {
      userId: updated._id.toString(),
      publicKey: updated.publicKey,
      keyVersion: updated.keyVersion || 1,
    };
  },

  getPublicKey: async (targetUserId) => {
    const User = require("../models/User");
    const user = await User.findById(targetUserId).select("_id publicKey keyVersion isDeleted");
    if (!user || user.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    return {
      userId: user._id.toString(),
      publicKey: user.publicKey || null,
      keyVersion: user.keyVersion || 1,
    };
  },

  saveKeyBackup: async (
    userId,
    { salt, iv, ciphertext, version = 1, backupType = "password", slot = "primary" }
  ) => {
    const User = require("../models/User");
    const targetField = slot === "recovery" ? "recoveryKeyBackup" : "privateKeyBackup";
    const resolvedType =
      slot === "recovery" ? "recovery_code" : backupType || "password";
    const updated = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          [targetField]: {
            salt,
            iv,
            ciphertext,
            version: version || 1,
            backupType: resolvedType,
          },
        },
      },
      { new: true, select: "_id" }
    );
    if (!updated) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    return {
      userId: updated._id.toString(),
      saved: true,
      version: version || 1,
      backupType: resolvedType,
      slot,
    };
  },

  getKeyBackup: async (userId, slot = "primary") => {
    const User = require("../models/User");
    const targetField = slot === "recovery" ? "recoveryKeyBackup" : "privateKeyBackup";
    const user = await User.findById(userId).select(`+${targetField} _id`);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    const backup = user[targetField];
    if (!backup || !backup.ciphertext || !backup.salt || !backup.iv) {
      return null;
    }
    return {
      salt: backup.salt,
      iv: backup.iv,
      ciphertext: backup.ciphertext,
      version: backup.version || 1,
      backupType: backup.backupType || (slot === "recovery" ? "recovery_code" : "password"),
      slot,
    };
  },

  // ==========================================
  // 🔥 Account Lifecycle
  // ==========================================

  scheduleAccountDeletion: async (userId) => {
    const clean = UserDTO.userResponseDto({ userId });
    
    const user = await UserRepository.findById(clean.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    // Calculate 30-day grace period end date from constants
    const graceDays = APP_CONSTANTS.USER.ACCOUNT_DELETE_GRACE_DAYS || 30;
    const gracePeriodEndsAt = new Date(Date.now() + graceDays * 24 * 60 * 60 * 1000);

    // Update DB with soft-delete flag and grace period timestamp
    await UserRepository.scheduleAccountDeletion(clean.userId, gracePeriodEndsAt);

    // Invalidate all Redis caches instantly
    await CacheService.invalidateAllUserCaches(clean.userId);

    // 🔥 FIX: Emit AUTH.ACCOUNT_DELETION_INITIATED so authEvents queues the warning email
    eventBus.emit(EVENT_CONSTANTS.AUTH.ACCOUNT_DELETION_INITIATED, {
      userId: clean.userId,
      email: user.email,
      name: user.name || user.username,
      gracePeriodEndsAt: gracePeriodEndsAt.toISOString(),
      gracePeriodDays: graceDays
    });

    // Notify User domain of scheduled state (without deleting media)
    eventBus.emit(EVENT_CONSTANTS.USER.DELETION_SCHEDULED, {
      userId: clean.userId,
      gracePeriodEndsAt: gracePeriodEndsAt.toISOString()
    });

    logger.warn(`⚠️ Account scheduled for deletion for user ${clean.userId}. Grace period ends: ${gracePeriodEndsAt.toISOString()}`);

    return { 
      success: true, 
      gracePeriodEndsAt: gracePeriodEndsAt.toISOString(),
      message: `Account scheduled for deletion. You can log back in within ${graceDays} days to cancel.` 
    };
  }
};

module.exports = UserService;
