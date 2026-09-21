const APP_CONSTANTS = require("./appConstants");
const API_MESSAGES = require("./apiMessages");
const ERROR_CODES = require("./errorCodes");
const EVENT_CONSTANTS = require("./eventConstants");
const MESSAGE_TYPES = require("./messageTypes");
const NOTIFICATION_TYPES = require("./notificationTypes");
const NOTIFICATION_CATEGORIES = require("./notificationCategories");
const NOTIFICATION_PRIORITIES = require("./notificationPriorities");
const NOTIFICATION_STATUS = require("./notificationStatus");
const QUEUE_CONSTANTS = require("./queueConstants");
const ROLES = require("./roles");
const SOCKET_EVENTS = require("./socketEvents");
const STATUS_CODES = require("./statusCodes");
const MESSAGE_STATUS = require("./messageStatus");
const MESSAGE_PERMISSIONS = require("./messagePermissions");

module.exports = {
  APP_CONSTANTS,
  API_MESSAGES,
  ERROR_CODES,
  EVENT_CONSTANTS,
  MESSAGE_TYPES,
  MESSAGE_STATUS,
  MESSAGE_PERMISSIONS,
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_STATUS,
  ...QUEUE_CONSTANTS, // Using spread operator so NAMES, JOBS, and REDIS_STATUS are destructurable
  ROLES,
  SOCKET_EVENTS,
  STATUS_CODES,
};