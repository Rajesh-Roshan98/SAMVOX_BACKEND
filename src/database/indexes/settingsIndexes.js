/**
 * Settings Collection Indexes
 * Defines performance-optimized indexes for O(1) lookups.
 */
const setupSettingsIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("settings");

  console.log("⏳ Building Settings indexes...");

  // 1. Standard O(1) lookups
  // 🔥 Teacher Spec: userId must be uniquely indexed
  await collection.createIndex(
    { userId: 1 },
    {
      unique: true,
      name: "settings_user_id_unique_idx",
      background: true, // Creates the index without locking the database
    }
  );

  // 2. Cross-device offline synchronization
  // 🔥 FUTURE NEED: Allows secondary devices (e.g., Web App) to quickly check if settings 
  // have changed while they were offline by querying the updatedAt timestamp.
  await collection.createIndex(
    { userId: 1, updatedAt: -1 },
    {
      name: "settings_user_sync_idx",
      background: true,
    }
  );

  // 🛑 ARCHITECTURAL RULE: Do NOT index fields like 'appearance.theme' or 'notifications.sound'.
  // Indexing booleans or enums (low cardinality data) degrades database write performance 
  // without improving read speeds.

  console.log("✅ Settings indexes built.");
};

module.exports = setupSettingsIndexes;