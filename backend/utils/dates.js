// utils/dates.js
// UTC calendar-day helpers for the overview and dashboard endpoints.
// Event dates and task due dates are stored as UTC midnight, so "today" is also taken in UTC
// (the same rule the tasks "overdue" count and the events "upcoming" filter already use).

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfTodayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Whole days from today (UTC) to the given date's UTC day.
 * 0 = today, positive = future, negative = past, null = no date.
 */
function daysUntilUtc(date) {
  if (!date) return null;
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  const target = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  return Math.round((target - startOfTodayUtc().getTime()) / DAY_MS);
}

module.exports = { startOfTodayUtc, daysUntilUtc };
