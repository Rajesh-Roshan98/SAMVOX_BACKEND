const mongoose = require("mongoose");
const ROLES = require("../constants/roles");
// 🔥 Imported the central constants to replace magic numbers
const { VALIDATION } = require("../constants/appConstants");

const userSchema = new mongoose.Schema(
  {
    // 🔥 Unified 'name' field to match your profileController and validation
    name: { 
        type: String, 
        trim: true, 
        maxLength: VALIDATION.NAME_MAX_LENGTH // 🔥 Dynamic from constants
    },

    username: { 
        type: String, 
        required: true, 
        unique: true, 
        trim: true, 
        lowercase: true,
        index: true // 🚀 Teacher's Fix: Prevents full collection scans!
    },

    email: { 
        type: String, 
        required: true, 
        unique: true, 
        trim: true, 
        lowercase: true,
        index: true // 🚀 Added for fast login lookups
    },

    password: { 
        type: String, 
        required: true, 
        select: false 
    }, // Excluded from queries by default

    // 🔥 Added bio (required by your profileValidation)
    bio: {
        type: String,
        trim: true,
        maxLength: VALIDATION.BIO_MAX_LENGTH, // 🔥 Dynamic from constants
        default: ""
    },

    avatar: { 
        type: String, 
        default: "",
        maxLength: VALIDATION.AVATAR_URL_MAX_LENGTH // 🔥 Dynamic from constants
    }, // URL to Cloudinary
    
    // 🔥 Added coverImage (required by your profileValidation)
    coverImage: {
        type: String,
        default: "",
        maxlength: VALIDATION.COVER_IMAGE_URL_MAX_LENGTH // 🔥 Dynamic from constants
    },

    role: { 
        type: String, 
        enum: Object.values(ROLES.SYSTEM), 
        default: ROLES.SYSTEM.USER 
    },

    status: { 
        type: String, 
        enum: ["online", "offline", "away"], 
        default: "offline" 
    },
    
    lastSeen: { 
        type: Date, 
        default: Date.now 
    },
    
    isEmailVerified: { 
        type: Boolean, 
        default: false 
    },

    // 🔥 Added isDeleted (CRITICAL: Your profileRepository relies on this!)
    isDeleted: {
        type: Boolean,
        default: false,
        index: true // 🚀 Indexed because every single query filters by this
    }
  },
  { 
    timestamps: true,
    minimize: true // Drops empty objects
  }
);

module.exports = mongoose.model("User", userSchema);