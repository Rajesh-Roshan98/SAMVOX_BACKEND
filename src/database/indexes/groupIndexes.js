/**
 * Group Collection Indexes
 * Optimizes loading a user's group chats and searching for groups.
 */
const setupGroupIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("groups");

  // 1. The Inbox Index: Quickly finds every group a specific user is a part of.
  // 🔥 UPDATED: Matches teacher's requirement for members.user array of objects
  await collection.createIndex({ "members.user": 1 });
  
  // 2. The Owner Index: Quickly finds groups created by a specific user.
  await collection.createIndex({ creator: 1 });

  // 🔥 NEW: The Admins Index: Optimizes permission checks for admins.
  await collection.createIndex({ admins: 1 });

  // 3. Text Search Index: Allows users to search for groups by name or description.
  await collection.createIndex({ 
    name: "text", 
    description: "text" 
  }, {
    weights: { name: 3, description: 1 },
    name: "group_text_search"
  });

  // ==========================================
  // 🔥 NEW: Added from Strategy & Group Model Updates
  // ==========================================

  // 4. Invite Link Index: Ensures fast lookups when a user clicks a join link, while preventing duplicates.
  await collection.createIndex(
    { inviteCode: 1 }, 
    { unique: true, sparse: true }
  );
  await collection.createIndex(
    { inviteCodeHash: 1 },
    { unique: true, sparse: true }
  );

  // 🔥 NEW: Last Activity Index: Optimizes sorting the chat inbox by most recently active groups.
  await collection.createIndex({ lastActivity: -1 });

  // 5. Soft-Delete Optimization: Speeds up database queries by quickly filtering out deleted groups.
  await collection.createIndex({ isDeleted: 1 });

};

module.exports = setupGroupIndexes;