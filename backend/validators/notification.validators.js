// validators/notification.validators.js
// Input rules for /api/notifications. The recipient always comes from the session;
// any user id, "isRead" or "recipientId" a client sends is ignored.

const { z } = require("zod");
const { idSchema } = require("./budget.validators");

const NOTIFICATION_LIMITS = Object.freeze({ PAGE_SIZE_DEFAULT: 20, PAGE_SIZE_MAX: 50 });

// GET /api/notifications?page=&limit=
const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1),
  limit: z.coerce
    .number()
    .int("limit must be a whole number")
    .min(1, "limit must be at least 1")
    .max(NOTIFICATION_LIMITS.PAGE_SIZE_MAX, `limit must be at most ${NOTIFICATION_LIMITS.PAGE_SIZE_MAX}`)
    .default(NOTIFICATION_LIMITS.PAGE_SIZE_DEFAULT),
});

// :notificationId
const notificationParamsSchema = z.object({
  notificationId: idSchema("notification id"),
});

module.exports = { NOTIFICATION_LIMITS, listNotificationsQuerySchema, notificationParamsSchema };
