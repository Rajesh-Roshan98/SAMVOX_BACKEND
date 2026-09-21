/**
 * @file notificationMapper.js
 * @description Transforms raw Notification Mongoose documents and aggregates into standardized client payloads.
 */

const NotificationMapper = {
  /**
   * Maps a single Notification document/object into a formatted response object.
   * @param {Object} notification - Mongoose document or plain JavaScript object
   * @returns {Object|null}
   */
  toNotificationResponse: (notification) => {
    if (!notification) return null;

    // Safely extract sender subdocument or populated reference
    let sender = null;
    if (notification.senderId) {
      if (typeof notification.senderId === "object" && notification.senderId._id) {
        sender = {
          id: notification.senderId._id.toString(),
          name: notification.senderId.name || "",
          username: notification.senderId.username || "",
          avatar: notification.senderId.avatar || null,
        };
      } else {
        sender = { id: notification.senderId.toString() };
      }
    }

    return {
      id: notification._id ? notification._id.toString() : notification.id || null,
      recipientId: notification.recipientId?._id
        ? notification.recipientId._id.toString()
        : notification.recipientId?.toString() || null,
      sender,
      type: notification.type,
      category: notification.category,
      priority: notification.priority,
      status: notification.status,
      title: notification.title,
      body: notification.body,
      
      // Dynamic polymorphic target reference (Chat, Group, User, Message)
      targetId: notification.targetId?._id
        ? notification.targetId._id.toString()
        : notification.targetId
        ? notification.targetId.toString()
        : null,
      targetModel: notification.targetModel || null,

      // Metadata and custom attributes
      data: notification.data || {},
      actionUrl: notification.actionUrl || null,
      channels: Array.isArray(notification.channels) ? notification.channels : ["in_app"],

      // Delivery & Read Status flags
      isRead: Boolean(notification.isRead),
      readAt: notification.readAt || null,
      isDelivered: Boolean(notification.isDelivered),
      deliveredAt: notification.deliveredAt || null,

      // Timestamps
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
    };
  },

  /**
   * Maps an array of notifications or a paginated envelope.
   * @param {Array|Object} data - Array of notifications or { notifications, pagination }
   * @param {Object} [paginationMeta] - Optional pagination metadata
   * @returns {Array|Object}
   */
  toNotificationListResponse: (data, paginationMeta = null) => {
    if (!data) return [];

    // Handle when an array is passed directly
    if (Array.isArray(data)) {
      const mappedList = data.map(NotificationMapper.toNotificationResponse).filter(Boolean);
      if (paginationMeta) {
        return {
          notifications: mappedList,
          pagination: paginationMeta,
        };
      }
      return mappedList;
    }

    // Handle when a paginated wrapper object is passed
    if (data.notifications && Array.isArray(data.notifications)) {
      return {
        notifications: data.notifications
          .map(NotificationMapper.toNotificationResponse)
          .filter(Boolean),
        pagination: data.pagination || {},
      };
    }

    return [];
  },

  /**
   * Formats unread count with optional category breakdown.
   * @param {Number} totalCount - Total unread notifications count
   * @param {Object} [categoryBreakdown] - Count grouped by category
   * @returns {Object}
   */
  toUnreadCountResponse: (totalCount = 0, categoryBreakdown = {}) => ({
    unreadCount: Number(totalCount) || 0,
    categories: categoryBreakdown || {},
  }),
};

module.exports = NotificationMapper;