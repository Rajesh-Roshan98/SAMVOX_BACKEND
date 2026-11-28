/**
 * User Collection Indexes
 * Optimizes authentication lookups, user searches, presence tracking, and relationships.
 */
const setupUserIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("users");

  // 1. Unique Lookups for Authentication (partial unique index matches User.js soft-delete rule)
  try {
    if (typeof collection.indexes === "function") {
      const existingIndexes = await collection.indexes();
      const legacyEmailIndex = existingIndexes.find((idx) => idx.name === "email_1");
      if (legacyEmailIndex && !legacyEmailIndex.partialFilterExpression) {
        await collection.dropIndex("email_1");
      }
    }
  } catch (err) {
    // Ignore if collection or index does not exist yet
  }

  await collection.createIndex(
    { email: 1 },
    { unique: true, partialFilterExpression: { isDeleted: false } }
  );

  // Safely sync username index: if a legacy non-sparse index exists in MongoDB, drop it to prevent conflict
  try {
    if (typeof collection.indexes === "function") {
      const existingIndexes = await collection.indexes();
      const legacyUsernameIndex = existingIndexes.find((idx) => idx.name === "username_1");
      if (legacyUsernameIndex && !legacyUsernameIndex.sparse) {
        await collection.dropIndex("username_1");
      }
    }
  } catch (err) {
    // Ignore if collection or index does not exist yet
  }

  await collection.createIndex({ username: 1 }, { unique: true, sparse: true });
  await collection.createIndex({ name: 1 });

  // ==========================================
  // 🔥 AUTH MODULE & ACCOUNT SECURITY INDEXES
  // ==========================================
  // Compound index for fast login authentication (filters active vs deactivated users)
  await collection.createIndex({ email: 1, isActive: 1 });

  // Partial compound index for account cleanup background worker (matches cleanupJob.js query)
  await collection.createIndex(
    { isDeleted: 1, deletionScheduledAt: 1 },
    { partialFilterExpression: { isDeleted: true, deletionScheduledAt: { $exists: true } } }
  );

  // 2. General Soft-Delete Query Filter
  await collection.createIndex({ isDeleted: 1 });

  // 3. Presence & Status Lookups (Updated for Teacher's Strategy)
  // Replaced legacy { status: 1 } with compound presenceStatus and isOnline index
  await collection.createIndex({ presenceStatus: 1, isOnline: 1, isDeleted: 1 });
  await collection.createIndex({ lastSeen: -1 });

  // 🔥 3b. 7-Day Inactivity & Re-Engagement Candidate Scanner Index (Rules 1, 4, 5, 8)
  // Optimizes the daily 09:00 UTC cron scan to quickly fetch eligible inactive users
  await collection.createIndex(
    { 
      isDeleted: 1, 
      isActive: 1, 
      isEmailVerified: 1, 
      lastSeen: 1,
      lastReEngagementEmailSentAt: 1
    },
    { name: "inactive_reengagement_scanner_idx" }
  );

  // 4. Relationships & Contact Arrays Indexing
  // Indexing subdocument arrays for instant lookup during blocking/muting & contact queries
  await collection.createIndex({ blockedUsers: 1 });
  await collection.createIndex({ mutedUsers: 1 });
  await collection.createIndex({ "recentContacts.userId": 1 });
  await collection.createIndex({ "recentContacts.lastInteraction": -1 });

  // 5. Text Search Index for User Discovery (Search "raj", "roshan", etc.)
  await collection.createIndex(
    { 
      username: "text", 
      name: "text" 
    }, 
    {
      weights: { username: 3, name: 2 },
      name: "user_text_search"
    }
  );

};

module.exports = setupUserIndexes;