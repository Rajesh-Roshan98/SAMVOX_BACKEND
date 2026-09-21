const {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
} = require("../constants");

const NotificationDTO = {

  // Mark-as-read parser (supports array, single ID, and optional category)
  toMarkAsRead: (body) => ({
    notificationIds: Array.isArray(body.notificationIds)
      ? body.notificationIds
      : body.notificationId
      ? [body.notificationId]
      : [],
    category: body.category || null,
  }),

  // Generic internal creation payload formatter for event listeners
  toCreatePayload: (data) => ({
    recipientId: data.recipientId || data.recipient,
    senderId: data.senderId || null,
    type: data.type,
    category: data.category || NOTIFICATION_CATEGORIES.CHAT,
    priority: data.priority || NOTIFICATION_PRIORITIES.NORMAL,
    title: data.title,
    body: data.body || data.content,
    targetId: data.targetId || null,
    targetModel: data.targetModel || null,
    actionUrl: data.actionUrl || null,
    channels: data.channels || ["in_app"],
    idempotencyKey: data.idempotencyKey || null,
    data: data.data || {},
    groupKey: data.groupKey || null,
    expiresAt: data.expiresAt || null,
  }),

  // Formats a single notification document into clean client JSON
  toResponse: (doc) => {
    if (!doc) return null;
    return {
      id: doc._id?.toString() || doc.id,
      recipientId: doc.recipientId?._id?.toString() || doc.recipientId?.toString() || doc.recipient?.toString(),
      sender: doc.senderId
        ? typeof doc.senderId === "object" && doc.senderId._id
          ? {
              id: doc.senderId._id.toString(),
              name: doc.senderId.name,
              username: doc.senderId.username,
              avatar: doc.senderId.avatar || null,
            }
          : { id: doc.senderId.toString() }
        : null,
      type: doc.type,
      category: doc.category,
      priority: doc.priority,
      status: doc.status,
      title: doc.title,
      body: doc.body || doc.content,
      targetId: doc.targetId?._id?.toString() || doc.targetId?.toString() || null,
      targetModel: doc.targetModel || null,
      data: doc.data || {},
      isRead: Boolean(doc.isRead),
      readAt: doc.readAt || null,
      isDelivered: Boolean(doc.isDelivered),
      deliveredAt: doc.deliveredAt || null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      actionUrl: doc.actionUrl || null,
      channels: doc.channels || ["in_app"],
    };
  },

  // Formats paginated query results with pagination metadata
  toResponseList: (notifications, pagination = {}) => ({
    notifications: Array.isArray(notifications)
      ? notifications.map((n) => NotificationDTO.toResponse(n))
      : [],
    pagination: {
      total: pagination.total || 0,
      page: pagination.page || 1,
      limit: pagination.limit || 20,
      totalPages: pagination.totalPages || 0,
      hasNextPage: Boolean(pagination.hasNextPage),
      hasPrevPage: Boolean(pagination.hasPrevPage),
    },
  }),

  // Formats badge unread counters
  toUnreadCountResponse: (count, categoryBreakdown = {}) => ({
    unreadCount: count || 0,
    categories: categoryBreakdown,
  }),
};

module.exports = NotificationDTO;