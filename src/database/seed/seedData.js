require("dotenv").config({ path: "../../.env" });
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectWithRetry = require("../../config/dbConnect");

const setupUserIndexes = require("../indexes/userIndexes");
const setupAuthIndexes = require("../indexes/authIndexes"); // 🔥 NEW
const setupChatIndexes = require("../indexes/chatIndexes");
const setupMessageIndexes = require("../indexes/messageIndexes");
const setupGroupIndexes = require("../indexes/groupIndexes");
const setupSettingsIndexes = require("../indexes/settingsIndexes");

// 📦 Models
const User = require("../../models/User");
const Session = require("../../models/Session"); // 🔥 NEW
const Otp = require("../../models/Otp"); // 🔥 NEW
const Chat = require("../../models/Chat");
const Message = require("../../models/Message");
const Group = require("../../models/Group");
const Settings = require("../../models/Settings");

const { ROLES, MESSAGE_TYPES, APP_CONSTANTS } = require("../../constants");

const seedDatabase = async () => {
  try {
    console.log("🌱 Starting Database Seeding Process...");

    // 1. Connect to Database
    await connectWithRetry(3, 2000);

    // 2. Build explicit indexes
    await setupUserIndexes(mongoose);
    await setupAuthIndexes(mongoose); // 🔥 NEW
    await setupChatIndexes(mongoose);
    await setupMessageIndexes(mongoose);
    await setupGroupIndexes(mongoose);
    await setupSettingsIndexes(mongoose);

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

// Execute the script
seedDatabase();