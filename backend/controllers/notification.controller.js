// controllers/notification.controller.js
// HTTP layer for in-app notifications. req.user.id is the signed-in user (any role);
// every operation is limited to that user's own notifications.

const notificationService = require("../services/notification.service");
const { sendSuccess } = require("../utils/response");

// GET /api/notifications?page=&limit=
async function list(req, res) {
  const { notifications, meta } = await notificationService.listNotifications(req.user.id, req.validated.query);
  return sendSuccess(res, { notifications }, { meta });
}

// GET /api/notifications/unread-count
async function unreadCount(req, res) {
  return sendSuccess(res, await notificationService.getUnreadCount(req.user.id));
}

// PATCH /api/notifications/:notificationId/read
async function markRead(req, res) {
  const result = await notificationService.markAsRead(req.user.id, req.validated.params.notificationId);
  return sendSuccess(res, result);
}

// PATCH /api/notifications/read-all
async function markAllRead(req, res) {
  const result = await notificationService.markAllAsRead(req.user.id);
  return sendSuccess(res, result, { message: "All notifications marked as read" });
}

module.exports = { list, unreadCount, markRead, markAllRead };
