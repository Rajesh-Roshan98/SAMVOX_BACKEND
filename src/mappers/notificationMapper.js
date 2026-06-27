const NotificationMapper = {
  toNotificationResponse: (notification) => {
    if (!notification) return null;

    return {
      id: notification._id.toString(),
      type: notification.type,
      content: notification.content,
      
      // Helps the frontend know what to open when the user clicks the notification
      targetId: notification.targetId ? notification.targetId.toString() : null,
      targetModel: notification.targetModel || null,
      
      isRead: notification.isRead,
      createdAt: notification.createdAt,
    };
  },
  
  toNotificationListResponse: (notifications) => {
    return notifications.map(NotificationMapper.toNotificationResponse);
  }
};

module.exports = NotificationMapper;