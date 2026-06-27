/**
 * System and Group Roles
 */
const ROLES = Object.freeze({
  // System-level roles
  SYSTEM: {
    USER: "user",
    MODERATOR: "moderator",
    ADMIN: "admin",
  },
  
  // Chat/Group-level roles
  GROUP: {
    MEMBER: "member",
    ADMIN: "admin",
    CREATOR: "creator", // Has absolute authority to delete the group
  }
});

module.exports = ROLES;