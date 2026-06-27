const NotificationDTO = {
  toCreateSystemAlert: (body) => ({
    recipient: body.recipientId,
    type: "system_alert",
    content: body.content,
    // Sender is deliberately left undefined for system alerts
  }),
  
  toMarkAsRead: (body) => ({
    notificationIds: body.notificationIds || [], 
  })
};

module.exports = NotificationDTO;