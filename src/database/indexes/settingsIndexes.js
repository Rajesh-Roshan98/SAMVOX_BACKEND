/**
 * Settings Collection Indexes
 * Defines performance-optimized indexes for O(1) lookups.
 */
const setupSettingsIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("settings");

  // Drop stale legacy `user_1` index if present (schema uses `userId`, not `user`)
  try {
    if (typeof collection.indexes === "function") {
      const existingIndexes = await collection.indexes();
      if (existingIndexes.some((idx) => idx.name === "user_1")) {
        await collection.dropIndex("user_1");
      }
    }
  } catch (err) {
    // Ignore if collection or index does not exist yet
  }

  // 1. Standard O(1) lookups (enforces unique 1-to-1 settings document per user)
  await collection.createIndex({ userId: 1 }, { unique: true });

  // 2. Cross-device offline synchronization (fast check for updatedAt timestamp)
  await collection.createIndex({ userId: 1, updatedAt: -1 });

  // 🛑 ARCHITECTURAL RULE: Do NOT index fields like 'appearance.theme' or 'notifications.sound'.
  // Indexing booleans or enums (low cardinality data) degrades database write performance 
  // without improving read speeds.

};

module.exports = setupSettingsIndexes;