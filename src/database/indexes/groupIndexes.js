/**
 * Group Collection Indexes
 * Optimizes loading a user's group chats and searching for groups.
 */
const setupGroupIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("groups");

  console.log("⏳ Building Group indexes...");

  // 1. The Inbox Index: Quickly finds every group a specific user is a part of.
  await collection.createIndex({ members: 1 });
  
  // 2. The Admin Index: Quickly finds groups created by a specific user.
  await collection.createIndex({ creator: 1 });

  // 3. Text Search Index: Allows users to search for groups by name or description.
  await collection.createIndex({ 
    name: "text", 
    description: "text" 
  }, {
    weights: { name: 3, description: 1 },
    name: "group_text_search"
  });

  console.log("✅ Group indexes built.");
};

module.exports = setupGroupIndexes;