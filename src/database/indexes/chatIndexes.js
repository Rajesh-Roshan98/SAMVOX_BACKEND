/**
 * Chat Collection Indexes
 * Optimizes the loading of a user's inbox/chat list.
 */
const setupChatIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("chats");

  console.log("⏳ Building Chat indexes...");

  // 🔥 UPGRADED: 'participants' is now an array of objects, so we index the nested 'userId'
  await collection.createIndex({ "participants.userId": 1 });
  
  // 🔥 NEW: Teacher requested index for chat type (replaces the old isGroupChat boolean)
  await collection.createIndex({ chatType: 1 });

  // 🔥 NEW: Teacher requested index for lastMessageAt (used for inbox sorting)
  await collection.createIndex({ lastMessageAt: -1 });

  // 🔥 NEW: Teacher requested index for updatedAt
  await collection.createIndex({ updatedAt: -1 });

  // 🔥 UPGRADED: Compound Index for loading the inbox sorted by the most recent activity.
  // This perfectly matches the sort({ lastMessageAt: -1 }) in chatRepository.js
  await collection.createIndex({ "participants.userId": 1, lastMessageAt: -1 });
  
  // 🔥 NEW: Teacher requested UNIQUE index for directChatKey to prevent duplicate 1-on-1 chats.
  // Note: sparse: true is CRITICAL here because Group Chats do NOT have a directChatKey,
  // and MongoDB would crash trying to enforce uniqueness on null values.
  await collection.createIndex(
    { "metadata.directChatKey": 1 }, 
    { unique: true, sparse: true }
  );

  console.log("✅ Chat indexes built.");
};

module.exports = setupChatIndexes;