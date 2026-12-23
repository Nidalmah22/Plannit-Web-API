// routes/notifications.routes.js
// In-app notifications, mounted at /api/notifications (see routes/index.js).
// Every route needs a valid token (any role); anonymous requests get 401.
// Users only ever see or change their own notifications.

const express = require("express");
const notificationController = require("../controllers/notification.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const {
  listNotificationsQuerySchema,
  notificationParamsSchema,
} = require("../validators/notification.validators");

const router = express.Router();

router.use(requireAuth);

// GET /api/notifications?page=&limit=  (newest first; meta has unreadCount)
router.get("/", validate({ query: listNotificationsQuerySchema }), notificationController.list);

// GET /api/notifications/unread-count
router.get("/unread-count", notificationController.unreadCount);

// PATCH /api/notifications/read-all  (registered before /:notificationId/read)
router.patch("/read-all", notificationController.markAllRead);

// PATCH /api/notifications/:notificationId/read
router.patch("/:notificationId/read", validate({ params: notificationParamsSchema }), notificationController.markRead);

module.exports = router;
