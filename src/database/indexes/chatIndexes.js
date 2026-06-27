/**
 * Chat Collection Indexes
 * Optimizes the loading of a user's inbox/chat list.
 */
const setupChatIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("chats");

  console.log("⏳ Building Chat indexes...");

  // Quick lookup for a user's chats
  await collection.createIndex({ participants: 1 });
  
  // Compound Index: Essential for loading the inbox sorted by the most recent activity
  await collection.createIndex({ participants: 1, updatedAt: -1 });
  
  // Filter for group chats vs direct messages
  await collection.createIndex({ isGroupChat: 1 });

  console.log("✅ Chat indexes built.");
};

module.exports = setupChatIndexes;