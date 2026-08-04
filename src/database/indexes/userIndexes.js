/**
 * User Collection Indexes
 * Optimizes authentication lookups, user searches, presence tracking, and relationships.
 */
const setupUserIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("users");

  console.log("⏳ Building User indexes...");

  // 1. Unique Lookups for Authentication
  await collection.createIndex({ email: 1 }, { unique: true });
  await collection.createIndex({ username: 1 }, { unique: true });

  // 2. Soft-Delete & General Query Filter
  await collection.createIndex({ isDeleted: 1 });

  // 3. Presence & Status Lookups (Updated for Teacher's Strategy)
  // Replaced legacy { status: 1 } with compound presenceStatus and isOnline index
  await collection.createIndex({ presenceStatus: 1, isOnline: 1, isDeleted: 1 });
  await collection.createIndex({ lastSeen: -1 });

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

  console.log("✅ User indexes built.");
};

module.exports = setupUserIndexes;