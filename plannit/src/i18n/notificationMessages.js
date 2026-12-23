// src/i18n/notificationMessages.js
// English/Arabic texts and helpers for the notification bell (Phase P4).
// Notification titles and messages themselves come from the backend in both languages
// (titleEn/titleAr, messageEn/messageAr).

const TEXT = {
  en: {
    title: "Notifications",
    markAllRead: "Mark all read",
    markingAll: "Marking…",
    empty: "You're all caught up!",
    emptyHint: "Booking updates will appear here.",
    loading: "Loading notifications",
    loadError: "We couldn't load your notifications.",
    markAllError: "We couldn't mark your notifications as read. Please try again.",
    retry: "Try again",
    loadMore: "Load more",
    loadingMore: "Loading…",
    loadMoreError: "Couldn't load more. Try again.",
    unreadLabel: (count) => `${count} unread`,
    newBadge: "New",
    justNow: "Just now",
  },
  ar: {
    title: "الإشعارات",
    markAllRead: "تعيين الكل كمقروء",
    markingAll: "جارٍ التعيين…",
    empty: "لا توجد إشعارات جديدة!",
    emptyHint: "ستظهر تحديثات الحجوزات هنا.",
    loading: "جارٍ تحميل الإشعارات",
    loadError: "تعذّر تحميل الإشعارات.",
    markAllError: "تعذّر تعيين الإشعارات كمقروءة. حاول مرة أخرى.",
    retry: "إعادة المحاولة",
    loadMore: "عرض المزيد",
    loadingMore: "جارٍ التحميل…",
    loadMoreError: "تعذّر تحميل المزيد. حاول مرة أخرى.",
    unreadLabel: (count) => `${count} غير مقروءة`,
    newBadge: "جديد",
    justNow: "الآن",
  },
};

export const notificationText = (language) => TEXT[language === "ar" ? "ar" : "en"];

export const NOTIFICATION_PAGE_SIZE = 10;
// How often the unread count is refreshed while the tab is visible
export const NOTIFICATION_POLL_MS = 60 * 1000;

/** The notification's title and message in the current language */
export function localizeNotification(notification, language) {
  const ar = language === "ar";
  return {
    title: (ar ? notification.titleAr : notification.titleEn) || notification.titleEn || notification.titleAr || "",
    message:
      (ar ? notification.messageAr : notification.messageEn) || notification.messageEn || notification.messageAr || "",
  };
}

/**
 * Where a notification leads. The hash names the booking card so the page can scroll to it.
 *   BOOKING_REQUESTED (provider)          -> provider dashboard, Requests tab
 *   BOOKING_ACCEPTED / DECLINED (customer) -> My Bookings
 */
export function notificationTarget(notification) {
  const hash = notification.bookingId ? `#booking-${notification.bookingId}` : "";
  switch (notification.type) {
    case "BOOKING_REQUESTED":
      return `/provider?tab=requests${hash}`;
    case "BOOKING_ACCEPTED":
    case "BOOKING_DECLINED":
      return `/bookings${hash}`;
    default:
      return null;
  }
}

const UNITS = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "5 minutes ago" / "منذ 5 دقائق"; older than a week shows the date */
export function formatRelativeTime(value, language, now = Date.now()) {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  const locale = language === "ar" ? "ar" : "en";
  const seconds = Math.round((now - time) / 1000);
  if (seconds < 45) return notificationText(language).justNow;
  if (seconds > 7 * 24 * 3600) {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(time));
  }
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit);
  }
  return rtf.format(-Math.max(1, Math.round(seconds / 60)), "minute");
}
