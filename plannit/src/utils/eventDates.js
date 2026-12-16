// src/utils/eventDates.js
// Date helpers for events.
// The backend stores an event date as UTC midnight (e.g. "2027-05-14T00:00:00.000Z"),
// so dates are always read and formatted in UTC to avoid showing the previous day.

const DAY_MS = 24 * 60 * 60 * 1000;

// "2027-05-14T00:00:00.000Z" -> "2027-05-14" (value for <input type="date">)
export function toDateInputValue(isoDate) {
  if (!isoDate) return "";
  return String(isoDate).slice(0, 10);
}

// Readable date in the current language, e.g. "May 14, 2027" / "١٤ مايو ٢٠٢٧"
export function formatEventDate(isoDate, language) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

// Whole days from today (user's calendar day) to the event day.
// 0 = today, positive = future, negative = past, null = no date.
export function daysUntil(isoDate) {
  if (!isoDate) return null;
  const event = new Date(isoDate);
  if (Number.isNaN(event.getTime())) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const eventUtc = Date.UTC(event.getUTCFullYear(), event.getUTCMonth(), event.getUTCDate());
  return Math.round((eventUtc - todayUtc) / DAY_MS);
}

// Short relative label: "Today", "Tomorrow", "12 days left", "3 days ago"
export function relativeDayLabel(isoDate, text) {
  const days = daysUntil(isoDate);
  if (days === null) return "";
  if (days === 0) return text.today;
  if (days === 1) return text.tomorrow;
  if (days > 1) return text.daysLeft(days);
  return text.daysAgo(Math.abs(days));
}
