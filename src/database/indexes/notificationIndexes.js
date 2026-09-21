/**
 * Notification Collection Indexes
 * Initializes and syncs all database indexes for notification collections.
 */
const setupNotificationIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("notifications");

  // ==========================================
  // NOTIFICATION MODEL INDEXES
  // ==========================================
  // 1. Primary Inbox Feed Index
  // Optimizes: GET /api/v1/notifications (Paginated chronological feed excluding soft-deleted)
  await collection.createIndex({ recipientId: 1, isDeleted: 1, createdAt: -1 });

  // 2. Real-Time Unread Badge Counter Index
  // Optimizes: GET /api/v1/notifications/unread-count & badge queries
  await collection.createIndex({ recipientId: 1, isRead: 1, isDeleted: 1 });

  // 3. Category & Tab Filter Index
  // Optimizes: GET /api/v1/notifications?category=CHAT|GROUP|SECURITY
  await collection.createIndex({ recipientId: 1, category: 1, isDeleted: 1, createdAt: -1 });

  // 4. Deduplication & Anti-Spam Throttling Index
  // Optimizes: Finding recent duplicate notification bursts by groupKey within time windows
  await collection.createIndex({ recipientId: 1, groupKey: 1, createdAt: -1 });

  // 5. Polymorphic Entity Cleanup / Target Query Index
  // Optimizes: Finding all notifications linked to a deleted message, chat, or group
  await collection.createIndex(
    { targetId: 1, targetModel: 1, isDeleted: 1 },
    { sparse: true }
  );

  // 6. Dynamic TTL (Time-To-Live) Expiration Index
  // Optimizes: MongoDB background daemon automatically purges documents when Date.now() >= expiresAt
  await collection.createIndex(
    { expiresAt: 1 },
    {
      expireAfterSeconds: 0,
      partialFilterExpression: { expiresAt: { $type: "date" } },
    }
  );

  // 7. Distributed Idempotency Key Lookup (Prevents duplicate worker dispatches)
  await collection.createIndex(
    { idempotencyKey: 1 },
    { unique: true, sparse: true }
  );

  // 8. Push Delivery Worker Queue Index
  await collection.createIndex({ isDelivered: 1, channels: 1, createdAt: 1 });
};

module.exports = setupNotificationIndexes;