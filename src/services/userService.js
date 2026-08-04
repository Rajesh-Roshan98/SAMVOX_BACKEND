const UserRepository = require("../repositories/userRepository");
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

    let stats = { mutualGroupsCount: 0, totalGroupsCount: 0 };

    if (currentUserId && currentUserId.toString() !== clean.userId.toString()) {
      const mutualGroups = await UserRepository.getMutualGroups(currentUserId, clean.userId);
      stats.mutualGroupsCount = mutualGroups.length;
    }

    return UserMapper.toPublicProfile(user, stats);
  },

  getUserPresence: async (userId) => {
    const clean = UserDTO.userResponseDto({ userId });
    
    const user = await UserRepository.findPresenceById(clean.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    return UserMapper.toPresenceResponse(user);
  },

  updateProfile: async (userId, updateData) => {
    const cleanParams = UserDTO.userResponseDto({ userId });
    
    // Apply DTO safely: Sanitize bio/name/avatar, but keep socket system fields (isOnline) intact
    const sanitizedData = UserDTO.userProfileDto(updateData);

    const updatedUser = await UserRepository.updateUser(cleanParams.userId, sanitizedData);
    
    if (!updatedUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    // 🔥 Cache Invalidation (Delegated to CacheService)
    await CacheService.invalidateAllUserCaches(cleanParams.userId);

    // Event Triggers
    if (sanitizedData.isOnline === true) {
      eventBus.emit(EVENT_CONSTANTS.USER.ONLINE, { userId: cleanParams.userId, lastSeen: null });
    } else if (sanitizedData.isOnline === false) {
      eventBus.emit(EVENT_CONSTANTS.USER.OFFLINE, { userId: cleanParams.userId, lastSeen: sanitizedData.lastSeen });
    }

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

    eventBus.emit(EVENT_CONSTANTS.USER.PRIVACY_UPDATED, {
      userId: cleanParams.userId,
      presenceSettings: cleanData
    });

    return UserMapper.toPresenceResponse(updatedUser);
  },

  // ==========================================
  // 🔥 User Relationships & Safety
  // ==========================================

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

  getMutualGroups: async (currentUserId, targetUserId) => {
    const clean = UserDTO.userRelationshipDto(currentUserId, targetUserId);
    return await UserRepository.getMutualGroups(clean.currentUserId, clean.targetUserId);
  },

  // ==========================================
  // 🔥 Account Lifecycle
  // ==========================================

  deleteAccount: async (userId) => {
    const clean = UserDTO.userResponseDto({ userId });
    
    const user = await UserRepository.findById(clean.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    await UserRepository.updateUser(clean.userId, { isDeleted: true, isOnline: false, presenceStatus: "offline" });
    await CacheService.invalidateAllUserCaches(clean.userId);

    eventBus.emit(EVENT_CONSTANTS.USER.DELETED, {
      userId: clean.userId,
      avatarPublicId: user.avatar || null,
      coverImagePublicId: user.coverImage || null
    });

    return { success: true, message: API_MESSAGES.DELETED };
  }
};

module.exports = UserService;
