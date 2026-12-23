// services/notification.service.js
// In-app notifications (Phase P4).
//
// Rules:
// - Notifications are only created by the server, inside the same database transaction as
//   the booking change they describe: if the booking change fails or rolls back, no
//   notification exists; if it commits, the notification commits with it.
// - One notification per (booking request, type), enforced by a unique index. Creation uses
//   ON CONFLICT DO NOTHING, so a retry or a repeated transition can never add a second one.
// - Every read and update is scoped to the signed-in recipient. Someone else's notification
//   is always 404 (never 403), so ids cannot be probed.
// - Text is stored in English and Arabic (like listing titles). It names the customer by
//   their display name only; never an email address or account id.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");

const notFound = () => ApiError.notFound("Notification not found");

const select = {
  id: true,
  type: true,
  titleEn: true,
  titleAr: true,
  messageEn: true,
  messageAr: true,
  isRead: true,
  readAt: true,
  createdAt: true,
  bookingRequestId: true,
};

function format(row) {
  return {
    id: row.id,
    type: row.type,
    titleEn: row.titleEn,
    titleAr: row.titleAr,
    messageEn: row.messageEn,
    messageAr: row.messageAr,
    isRead: row.isRead,
    readAt: row.readAt,
    createdAt: row.createdAt,
    bookingId: row.bookingRequestId,
  };
}

// ---------------------------------------------------------------------------
// Booking notification text
// ---------------------------------------------------------------------------

const dateOnly = (date) => date.toISOString().slice(0, 10);

function listingTitles(booking) {
  const en = booking.listingTitleEn || booking.listingTitleAr || "your listing";
  const ar = booking.listingTitleAr || booking.listingTitleEn || "الإعلان";
  return { en, ar };
}

/**
 * Builds the row for a booking event.
 * booking: { id, eventDate, guestCount, listingTitleEn, listingTitleAr, providerName, providerResponse }
 */
function bookingNotificationData(type, booking, { recipientId, customerName } = {}) {
  const title = listingTitles(booking);
  const date = dateOnly(booking.eventDate);
  const base = { type, recipientId, bookingRequestId: booking.id };

  if (type === "BOOKING_REQUESTED") {
    const name = customerName || "A customer";
    const nameAr = customerName || "أحد العملاء";
    return {
      ...base,
      titleEn: "New booking request",
      titleAr: "طلب حجز جديد",
      messageEn: `${name} requested “${title.en}” for ${date} (${booking.guestCount} guests).`,
      messageAr: `أرسل ${nameAr} طلب حجز لـ«${title.ar}» بتاريخ ${date}، عدد الضيوف: ${booking.guestCount}.`,
    };
  }

  const replied = Boolean(booking.providerResponse);
  if (type === "BOOKING_ACCEPTED") {
    return {
      ...base,
      titleEn: "Booking request accepted",
      titleAr: "تم قبول طلب الحجز",
      messageEn: `${booking.providerName} accepted your request for “${title.en}” on ${date}.${replied ? " They left you a reply." : ""}`,
      messageAr: `قبل ${booking.providerName} طلبك لـ«${title.ar}» بتاريخ ${date}.${replied ? " وترك لك ردًا." : ""}`,
    };
  }

  if (type === "BOOKING_DECLINED") {
    return {
      ...base,
      titleEn: "Booking request declined",
      titleAr: "تم رفض طلب الحجز",
      messageEn: `${booking.providerName} declined your request for “${title.en}” on ${date}.${replied ? " They left you a reply." : ""}`,
      messageAr: `اعتذر ${booking.providerName} عن طلبك لـ«${title.ar}» بتاريخ ${date}.${replied ? " وترك لك ردًا." : ""}`,
    };
  }

  throw new Error(`Unknown notification type: ${type}`);
}

/**
 * Creates the notification for a booking event using the caller's transaction client.
 * A second call for the same booking and type is ignored (unique index + skipDuplicates).
 */
async function notifyBookingEvent(tx, type, booking, options) {
  if (!options?.recipientId) return 0; // e.g. the provider account no longer exists
  const { count } = await tx.notification.createMany({
    data: [bookingNotificationData(type, booking, options)],
    skipDuplicates: true,
  });
  return count;
}

// ---------------------------------------------------------------------------
// Recipient endpoints
// ---------------------------------------------------------------------------

const unreadCountFor = (recipientId) => prisma.notification.count({ where: { recipientId, isRead: false } });

/** GET /api/notifications?page=&limit= (newest first) */
async function listNotifications(recipientId, { page, limit }) {
  const where = { recipientId };
  const [total, rows, unreadCount] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select,
    }),
    unreadCountFor(recipientId),
  ]);
  return {
    notifications: rows.map(format),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), unreadCount },
  };
}

/** GET /api/notifications/unread-count */
async function getUnreadCount(recipientId) {
  return { unreadCount: await unreadCountFor(recipientId) };
}

/** PATCH /api/notifications/:notificationId/read (idempotent) */
async function markAsRead(recipientId, notificationId) {
  await prisma.notification.updateMany({
    where: { id: notificationId, recipientId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  const row = await prisma.notification.findFirst({ where: { id: notificationId, recipientId }, select });
  if (!row) throw notFound();
  return { notification: format(row), unreadCount: await unreadCountFor(recipientId) };
}

/** PATCH /api/notifications/read-all */
async function markAllAsRead(recipientId) {
  const { count } = await prisma.notification.updateMany({
    where: { recipientId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { updated: count, unreadCount: await unreadCountFor(recipientId) };
}

module.exports = {
  bookingNotificationData,
  notifyBookingEvent,
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
