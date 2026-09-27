const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../../.env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { connectDB } = require("../../config/dbConnect");

const setupUserIndexes = require("../indexes/userIndexes");
const setupAuthIndexes = require("../indexes/authIndexes"); // 🔥 NEW
const setupChatIndexes = require("../indexes/chatIndexes");
const setupMessageIndexes = require("../indexes/messageIndexes");
const setupGroupIndexes = require("../indexes/groupIndexes");
const setupSettingsIndexes = require("../indexes/settingsIndexes");
const setupNotificationIndexes = require("../indexes/notificationIndexes"); // 🔥 INJECTED NOTIFICATION INDEXES

// 📦 Models
const User = require("../../models/User");
const Session = require("../../models/Session"); // 🔥 NEW
const Otp = require("../../models/Otp"); // 🔥 NEW
const Chat = require("../../models/Chat");
const Message = require("../../models/Message");
const Group = require("../../models/Group");
const Settings = require("../../models/Settings");
const Notification = require("../../models/Notification"); // 🔥 INJECTED NOTIFICATION MODEL

const { 
  ROLES, 
  MESSAGE_TYPES, 
  APP_CONSTANTS,
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_STATUS
} = require("../../constants");

const seedDatabase = async () => {
  try {
    if (process.env.NODE_ENV === "production") {
      console.error("🚨 CRITICAL SAFETY STOP: Cannot execute database seeder in production mode!");
      if (require.main === module) process.exit(1);
      return false;
    }

    console.log("🌱 Starting Database Seeding Process...");

    // 1. Connect to Database
    await connectDB();

    // 2. Build explicit indexes
    await setupUserIndexes(mongoose);
    await setupAuthIndexes(mongoose); // 🔥 NEW
    await setupChatIndexes(mongoose);
    await setupMessageIndexes(mongoose);
    await setupGroupIndexes(mongoose);
    await setupSettingsIndexes(mongoose);
    await setupNotificationIndexes(mongoose); // 🔥 BUILD NOTIFICATION INDEXES

    // 3. Clear existing development data (WARNING: Ensure you don't run this in production!)
    if (process.env.NODE_ENV === "development") {
      console.log("🗑️ Clearing old development data...");
      await User.deleteMany({});
      await Session.deleteMany({}); // 🔥 NEW (Clears old active sessions)
      await Otp.deleteMany({});     // 🔥 NEW (Clears old OTPs)
      await Chat.deleteMany({});
      await Message.deleteMany({});
      await Group.deleteMany({});
      await Settings.deleteMany({});
      await Notification.deleteMany({}); // 🔥 CLEAR OLD NOTIFICATIONS

      // 4. Create a default Admin User
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash("Admin@1234", salt);

      const adminUser = await User.create({
        username: "admin_master",
        email: "admin@chat.local",
        password: hashedPassword,
        name: "System Admin",
        role: ROLES.SYSTEM.ADMIN || "admin",
        status: "online", // Kept for backward compatibility virtual
        // ==========================================
        // 🔥 INJECTED NEW USER MODULE FIELDS
        // ==========================================
        isOnline: true,
        presenceStatus: "online",
        statusMessage: "System Administrator",
        blockedUsers: [],
        mutedUsers: [],
        recentContacts: [],
        // ==========================================
        isEmailVerified: true,
      });

      console.log(`✅ Admin user created successfully: ${adminUser.email}`);

      // ==========================================
      // 5. GENERATE DUMMY DATA FOR UPLOAD TESTING
      // ==========================================
      console.log("👥 Generating test users, groups, and media messages...");

      const users = await User.insertMany([
        {
          name: "Rajesh Roshan",
          username: "rajesh_r",
          email: "rajesh@example.com",
          password: hashedPassword,
          bio: "Full-Stack Web Developer | MCA Candidate",
          role: ROLES.SYSTEM.USER || "user",
          status: "online",
          // 🔥 NEW FIELDS:
          isOnline: true,
          presenceStatus: "online",
          statusMessage: "Building SAMVOX Backend 🚀",
          blockedUsers: [],
          mutedUsers: [],
          recentContacts: [],
          isEmailVerified: true
        },
        {
          name: "S. Ganesh Kumar Prusty",
          username: "ganesh_k",
          email: "ganesh@example.com",
          password: hashedPassword,
          bio: "Software Engineering Collaborator",
          role: ROLES.SYSTEM.USER || "user",
          status: "offline",
          // 🔥 NEW FIELDS:
          isOnline: false,
          presenceStatus: "offline",
          statusMessage: "Collaborating on projects.",
          lastSeen: new Date(Date.now() - 3600000), // Offline for 1 hour
          blockedUsers: [],
          mutedUsers: [],
          recentContacts: [],
          isEmailVerified: true
        },
        {
          name: "Om Prasad Gouda",
          username: "om_prasad",
          email: "om@example.com",
          password: hashedPassword,
          bio: "Backend Architect",
          role: ROLES.SYSTEM.USER || "user",
          status: "away",
          // 🔥 NEW FIELDS:
          isOnline: true,
          presenceStatus: "away",
          statusMessage: "Deep work mode. Expect delayed replies.",
          blockedUsers: [],
          mutedUsers: [],
          recentContacts: [],
          isEmailVerified: true
        },
        {
          name: "Mahesh Kumar Dakua",
          username: "mahesh_sir",
          email: "mahesh.guide@example.com",
          password: hashedPassword,
          bio: "Academic Research Advisor",
          role: ROLES.SYSTEM.USER || "user",
          status: "online",
          // 🔥 NEW FIELDS:
          isOnline: true,
          presenceStatus: "online",
          statusMessage: "Reviewing Project Architectures",
          blockedUsers: [],
          mutedUsers: [],
          recentContacts: [],
          isEmailVerified: true
        }
      ]);

      // ==========================================
      // 🔥 NEW: GENERATE DEFAULT SETTINGS FOR ALL USERS
      // ==========================================
      console.log("⚙️ Generating default Settings for all test users...");
      const allUsers = [adminUser, ...users];
      const settingsPayload = allUsers.map(user => ({
        userId: user._id,
        ...APP_CONSTANTS.DEFAULTS.SETTINGS
      }));
      await Settings.insertMany(settingsPayload);
      console.log("✅ Default settings generated successfully.");

      // ==========================================
      // 🔥 UPGRADED: Create a 1-on-1 Chat Container
      // ==========================================
      const sortedDirectIds = [users[0]._id.toString(), users[3]._id.toString()].sort();
      const directChat = await Chat.create({
        chatType: APP_CONSTANTS.CHAT.TYPES.DIRECT,
        participants: [
          { userId: users[0]._id, role: ROLES.GROUP.MEMBER },
          { userId: users[3]._id, role: ROLES.GROUP.MEMBER }
        ],
        metadata: {
          directChatKey: `${sortedDirectIds[0]}_${sortedDirectIds[1]}`
        },
        unreadCounts: {
          [users[0]._id.toString()]: 0,
          [users[3]._id.toString()]: 0
        }
      });

      // Create a Group
      const projectGroup = await Group.create({
        name: "Cloud Security & UBA Research",
        description: "Detecting and Preventing Data Exfiltration in Cloud",
        creator: users[0]._id,
        admins: [users[0]._id],
        members: [
          { user: users[0]._id, role: ROLES.GROUP.CREATOR || "creator" },
          { user: users[1]._id, role: ROLES.GROUP.MEMBER || "member" },
          { user: users[2]._id, role: ROLES.GROUP.MEMBER || "member" }
        ], 
        isPublic: false
      });

      // ==========================================
      // 🔥 NEW: Create the corresponding Group Chat Container 
      // (As per Teacher's rules, Chat is the ultimate container for messages)
      // ==========================================
      const groupChat = await Chat.create({
        chatType: APP_CONSTANTS.CHAT.TYPES.GROUP,
        groupId: projectGroup._id,
        createdBy: users[0]._id,
        participants: [
          { userId: users[0]._id, role: ROLES.GROUP.CREATOR },
          { userId: users[1]._id, role: ROLES.GROUP.MEMBER },
          { userId: users[2]._id, role: ROLES.GROUP.MEMBER }
        ],
        metadata: {
          chatName: projectGroup.name,
          chatDescription: projectGroup.description
        },
        unreadCounts: {
          [users[0]._id.toString()]: 0,
          [users[1]._id.toString()]: 0,
          [users[2]._id.toString()]: 0
        }
      });

      // Create Messages (Testing the new mediaDetails backpack!)
      const messages = await Message.insertMany([
        {
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[3]._id,
          type: MESSAGE_TYPES.TEXT || "text",
          content: "Have you finalized the Isolation Forest implementation for the anomaly detection?",
          readBy: [users[0]._id]
        },
        {
          // 🔥 FIXED: Point targetId to the Chat Container instead of the Group model
          targetId: groupChat._id,
          targetModel: "Chat",
          sender: users[0]._id,
          type: MESSAGE_TYPES.DOCUMENT || "document",
          content: "Here is the latest technical seminar report on Ethical Issues in IT.",
          mediaUrl: "cloudinary_url_here",
          mediaDetails: {
            fileName: "Ethical_Issues_Report_Final.pdf",
            mimeType: "application/pdf",
            size: 2048576 
          }
        },
        {
          // 🔥 FIXED: Point targetId to the Chat Container
          targetId: groupChat._id,
          targetModel: "Chat",
          sender: users[1]._id,
          type: MESSAGE_TYPES.AUDIO || "audio",
          mediaUrl: "cloudinary_url_here",
          mediaDetails: {
            fileName: "audio-record-123.mp3",
            mimeType: "audio/mpeg",
            size: 512000,
            duration: 45 
          }
        },
        // ==========================================
        // 🔥 NEW: SEEDING PHASE 1, 2, AND 3 FEATURES
        // ==========================================
        {
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[0]._id, 
          type: MESSAGE_TYPES.TEXT || "text",
          content: "Just to clarify on the Isolation Forest: I have not used z-scores and iqr values in my project yet.",
          status: { sent: true, delivered: true, seen: true },
          reactions: [{ userId: users[3]._id, emoji: "✅" }],
          seenBy: [{ userId: users[3]._id, seenAt: new Date() }]
        },
        {
          // 🔥 FIXED: Point targetId to the Chat Container
          targetId: groupChat._id,
          targetModel: "Chat",
          sender: users[0]._id,
          type: MESSAGE_TYPES.POLL || "poll",
          content: "When should we schedule the next UBA platform review? Note: the role-based admin and user logic is already defined.",
          poll: {
            question: "When should we schedule the next UBA platform review?",
            options: [
              { option: "Monday 10 AM", votes: [users[1]._id] },
              { option: "Wednesday 2 PM", votes: [] }
            ]
          },
          mentions: [users[1]._id, users[2]._id], 
          pinned: true 
        },
        {
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[3]._id,
          type: MESSAGE_TYPES.LOCATION || "location",
          content: "Let's meet at the campus to discuss.",
          location: {
            lat: 19.0526,
            lng: 83.8211,
            address: "GIET University Campus"
          },
          isDisappearing: true,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) 
        }
      ]);

      // ==========================================
      // 🔥 UPGRADED: Update Last Messages including lastMessageSender
      // ==========================================
      // messages[5] is the Location message sent in the Direct Chat
      directChat.lastMessage = messages[5]._id;
      directChat.lastMessageSender = messages[5].sender;
      directChat.lastMessageAt = new Date(); // 🔥 NEW: Required for sorting
      await directChat.save();

      // messages[4] is the Poll message sent in the Group Chat
      groupChat.lastMessage = messages[4]._id;
      groupChat.lastMessageSender = messages[4].sender;
      groupChat.lastMessageAt = new Date(); // 🔥 NEW: Required for sorting
      await groupChat.save();
      
      console.log("✉️ Seeded messages and Conversation Containers successfully.");

      // ==========================================
      // 🔥 NEW: GENERATE NOTIFICATIONS DUMMY DATA
      // ==========================================
      console.log("🔔 Generating test notifications for development...");

      await Notification.insertMany([
        // 1. Direct Message Notification (Chat Category)
        {
          recipientId: users[0]._id,
          senderId: users[3]._id,
          type: NOTIFICATION_TYPES.NEW_MESSAGE,
          category: NOTIFICATION_CATEGORIES.CHAT,
          priority: NOTIFICATION_PRIORITIES.NORMAL,
          status: NOTIFICATION_STATUS.UNREAD,
          title: "Mahesh Kumar Dakua",
          body: "Have you finalized the Isolation Forest implementation for the anomaly detection?",
          targetId: directChat._id,
          targetModel: "Chat",
          data: { messageId: messages[0]._id },
          isRead: false,
          isDelivered: true,
          deliveredAt: new Date(),
          groupKey: `chat_${directChat._id}`
        },
        // 2. Mention Notification in Group Poll (Group Category)
        {
          recipientId: users[1]._id,
          senderId: users[0]._id,
          type: NOTIFICATION_TYPES.USER_MENTIONED,
          category: NOTIFICATION_CATEGORIES.GROUP,
          priority: NOTIFICATION_PRIORITIES.HIGH,
          status: NOTIFICATION_STATUS.UNREAD,
          title: "Cloud Security & UBA Research",
          body: "Rajesh Roshan mentioned you in a poll.",
          targetId: groupChat._id,
          targetModel: "Chat",
          data: { messageId: messages[4]._id, groupId: projectGroup._id },
          isRead: false,
          isDelivered: true,
          deliveredAt: new Date(),
          groupKey: `group_${projectGroup._id}`
        },
        // 3. Group Membership Add Notification (Group Category - Already Read)
        {
          recipientId: users[2]._id,
          senderId: users[0]._id,
          type: NOTIFICATION_TYPES.ADDED_TO_GROUP,
          category: NOTIFICATION_CATEGORIES.GROUP,
          priority: NOTIFICATION_PRIORITIES.NORMAL,
          status: NOTIFICATION_STATUS.READ,
          title: "Group Invitation",
          body: "You were added to 'Cloud Security & UBA Research' by Rajesh Roshan.",
          targetId: projectGroup._id,
          targetModel: "Group",
          data: { groupId: projectGroup._id },
          isRead: true,
          readAt: new Date(),
          isDelivered: true,
          deliveredAt: new Date()
        },
        // 4. Security Alert Notification (Security Category)
        {
          recipientId: users[0]._id,
          senderId: adminUser._id,
          type: NOTIFICATION_TYPES.SECURITY_ALERT,
          category: NOTIFICATION_CATEGORIES.SECURITY,
          priority: NOTIFICATION_PRIORITIES.CRITICAL,
          status: NOTIFICATION_STATUS.UNREAD,
          title: "New Device Login Detected",
          body: "A new login was recorded from Chrome on Windows.",
          targetId: users[0]._id,
          targetModel: "User",
          data: { ip: "127.0.0.1", device: "Desktop Chrome" },
          isRead: false,
          isDelivered: true,
          deliveredAt: new Date()
        },
        // 5. System Announcement Notification (System Category)
        {
          recipientId: users[0]._id,
          senderId: adminUser._id,
          type: NOTIFICATION_TYPES.SYSTEM_ANNOUNCEMENT,
          category: NOTIFICATION_CATEGORIES.SYSTEM,
          priority: NOTIFICATION_PRIORITIES.LOW,
          status: NOTIFICATION_STATUS.UNREAD,
          title: "SAMVOX Platform Update",
          body: "Notification and real-time streaming modules are now live!",
          targetId: adminUser._id,
          targetModel: "User",
          data: { version: "v1.2.0" },
          isRead: false,
          isDelivered: true,
          deliveredAt: new Date()
        }
      ]);

      console.log("✅ Seeded test notifications successfully.");
    }

    console.log("🎉 Seeding completed successfully!");
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Execute the script directly if invoked via CLI
if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;