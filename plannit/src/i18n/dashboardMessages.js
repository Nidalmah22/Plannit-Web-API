// src/i18n/dashboardMessages.js
// Bilingual text for the planning summary (Dashboard), the next-event strip (Home)
// and the extra Overview sections on Event Details.
// Kept separate from translations.js so existing translations stay untouched.
// Layout direction (RTL for Arabic, LTR for English) is applied by LanguageContext;
// this file only holds the text.

import { daysUntil } from "../utils/eventDates";

// Arabic counted nouns with the correct plural form (1 / 2 / 3-10 / 11+)
function arabicCount(n, { one, two, few, many }) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}

const arabicDays = (n) => arabicCount(n, { one: "يوم واحد", two: "يومان", few: "أيام", many: "يوماً" });
const arabicEvents = (n) =>
  arabicCount(n, { one: "مناسبة واحدة", two: "مناسبتان", few: "مناسبات", many: "مناسبة" });

const messages = {
  en: {
    // Planning summary (Dashboard)
    planningTitle: "Your planning",
    planningSubtitle: "A live summary of all your events",
    viewEvents: "View events",
    statEvents: "Events",
    statUpcoming: "Upcoming",
    statTasksDone: "Tasks done",
    statOverdue: "Overdue",
    statGuests: "Guests",
    statExpected: "Expected",
    // Next event / countdown
    nextEvent: "Next event",
    noUpcoming: "No upcoming dated events",
    noUpcomingDesc: "Add a date to an event to see a countdown here.",
    countdownToday: "Today!",
    countdownTomorrow: "Tomorrow",
    countdownDays: (n) => (n === 1 ? "1 day to go" : `${n} days to go`),
    daysUnit: (n) => (n === 1 ? "day" : "days"),
    openEvent: "Open event",
    moreUpcoming: (n) => (n === 1 ? "+1 more upcoming event" : `+${n} more upcoming events`),
    // Tasks
    dueTasksTitle: "Tasks due soon",
    noDueTasks: "No pending tasks with a due date.",
    dueToday: "Due today",
    dueTomorrow: "Due tomorrow",
    dueIn: (n) => `Due in ${n} days`,
    overdueBy: (n) => (n === 1 ? "Overdue by 1 day" : `Overdue by ${n} days`),
    tasksProgress: (p) => `${p}% of tasks completed`,
    priorities: { HIGH: "High", MEDIUM: "Medium", LOW: "Low" },
    // Guests
    rsvpTitle: "RSVPs",
    rsvpAccepted: "Accepted",
    rsvpPending: "Pending",
    rsvpDeclined: "Declined",
    responseRate: (p) => `${p}% response rate`,
    expectedAttendees: (n) => (n === 1 ? "1 expected attendee" : `${n} expected attendees`),
    noGuests: "No guests added yet.",
    // Budget
    budgetTitle: "Budget",
    budgetSpent: "Spent",
    budgetOf: "of",
    budgetRemaining: "Remaining",
    budgetOver: "Over budget",
    budgetPaid: "Paid",
    budgetUnpaid: "Unpaid",
    budgetPercentUsed: (p) => `${p}% used`,
    budgetEvents: (n) => (n === 1 ? "1 event with a budget" : `${n} events with a budget`),
    unbudgeted: "Spent on events without a budget",
    noBudget: "No budgets or expenses yet.",
    // Empty state
    emptyTitle: "Start planning your first event",
    emptyDesc: "Create an event to track its budget, tasks and guests here.",
    createEvent: "Create an event",
    // Home strip
    stripLabel: "Your next event",
    stripMore: (n) => (n === 1 ? "+1 more event" : `+${n} more events`),
    stripNoDate: (n) => (n === 1 ? "You have 1 event. Add a date to see a countdown." : `You have ${n} events. Add a date to see a countdown.`),
    stripAll: "All events",
    // Event overview extras
    overviewCountdown: "Countdown",
    overviewPast: (n) => (n === 1 ? "1 day ago" : `${n} days ago`),
    overviewNoDate: "No date set yet",
    nextTasksTitle: "Next tasks",
    noNextTasks: "No pending tasks.",
    noDueDate: "No due date",
    recentExpensesTitle: "Recent expenses",
    noRecentExpenses: "No expenses yet.",
    paid: "Paid",
    unpaid: "Unpaid",
    viewAll: "View all",
    budgetNotSet: "Budget not set yet",
    // States
    loading: "Loading your planning summary...",
    retry: "Try again",
    // Errors
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errEventNotFound: "This event was not found. It may have been deleted.",
    errGeneric: "Could not load your planning summary. Please try again.",
  },
  ar: {
    // Planning summary (Dashboard)
    planningTitle: "تخطيطك",
    planningSubtitle: "ملخص مباشر لكل مناسباتك",
    viewEvents: "عرض المناسبات",
    statEvents: "المناسبات",
    statUpcoming: "القادمة",
    statTasksDone: "المهام المنجزة",
    statOverdue: "المتأخرة",
    statGuests: "الضيوف",
    statExpected: "الحضور المتوقع",
    // Next event / countdown
    nextEvent: "المناسبة القادمة",
    noUpcoming: "لا توجد مناسبات قادمة بتاريخ محدد",
    noUpcomingDesc: "أضف تاريخاً لمناسبة لترى العد التنازلي هنا.",
    countdownToday: "اليوم!",
    countdownTomorrow: "غداً",
    countdownDays: (n) => `متبقٍ ${arabicDays(n)}`,
    daysUnit: (n) => (n === 1 ? "يوم" : n === 2 ? "يومان" : n <= 10 ? "أيام" : "يوماً"),
    openEvent: "فتح المناسبة",
    moreUpcoming: (n) => `+ ${arabicEvents(n)} قادمة أخرى`,
    // Tasks
    dueTasksTitle: "مهام مستحقة قريباً",
    noDueTasks: "لا توجد مهام معلّقة بتاريخ استحقاق.",
    dueToday: "مستحقة اليوم",
    dueTomorrow: "مستحقة غداً",
    dueIn: (n) => `مستحقة بعد ${arabicDays(n)}`,
    overdueBy: (n) => `متأخرة ${arabicDays(n)}`,
    tasksProgress: (p) => `تم إنجاز ${p}% من المهام`,
    priorities: { HIGH: "عالية", MEDIUM: "متوسطة", LOW: "منخفضة" },
    // Guests
    rsvpTitle: "ردود الضيوف",
    rsvpAccepted: "مؤكد",
    rsvpPending: "بانتظار الرد",
    rsvpDeclined: "معتذر",
    responseRate: (p) => `نسبة الرد ${p}%`,
    expectedAttendees: (n) => `الحضور المتوقع: ${n}`,
    noGuests: "لم تتم إضافة ضيوف بعد.",
    // Budget
    budgetTitle: "الميزانية",
    budgetSpent: "المصروف",
    budgetOf: "من",
    budgetRemaining: "المتبقي",
    budgetOver: "تجاوز الميزانية",
    budgetPaid: "المدفوع",
    budgetUnpaid: "غير المدفوع",
    budgetPercentUsed: (p) => `تم استخدام ${p}%`,
    budgetEvents: (n) => `${arabicEvents(n)} بميزانية`,
    unbudgeted: "مصروف على مناسبات بدون ميزانية",
    noBudget: "لا توجد ميزانيات أو مصاريف بعد.",
    // Empty state
    emptyTitle: "ابدأ بتخطيط مناسبتك الأولى",
    emptyDesc: "أنشئ مناسبة لتتابع ميزانيتها ومهامها وضيوفها هنا.",
    createEvent: "إنشاء مناسبة",
    // Home strip
    stripLabel: "مناسبتك القادمة",
    stripMore: (n) => `+ ${arabicEvents(n)} أخرى`,
    stripNoDate: (n) => `لديك ${arabicEvents(n)}. أضف تاريخاً لترى العد التنازلي.`,
    stripAll: "كل المناسبات",
    // Event overview extras
    overviewCountdown: "العد التنازلي",
    overviewPast: (n) => `منذ ${arabicDays(n)}`,
    overviewNoDate: "لم يُحدَّد التاريخ بعد",
    nextTasksTitle: "المهام التالية",
    noNextTasks: "لا توجد مهام معلّقة.",
    noDueDate: "بدون تاريخ استحقاق",
    recentExpensesTitle: "آخر المصاريف",
    noRecentExpenses: "لا توجد مصاريف بعد.",
    paid: "مدفوع",
    unpaid: "غير مدفوع",
    viewAll: "عرض الكل",
    budgetNotSet: "لم تُحدَّد الميزانية بعد",
    // States
    loading: "جارٍ تحميل ملخص التخطيط...",
    retry: "حاول مرة أخرى",
    // Errors
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errEventNotFound: "لم يتم العثور على هذه المناسبة. ربما تم حذفها.",
    errGeneric: "تعذّر تحميل ملخص التخطيط. الرجاء المحاولة مرة أخرى.",
  },
};

export function dashboardText(language) {
  return messages[language] || messages.en;
}

/**
 * Converts an ApiError (src/services/http.js) into a user-friendly message.
 * 401 errors log the user out automatically in http.js.
 */
export function getDashboardErrorMessage(error, language) {
  const text = dashboardText(language);
  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "RATE_LIMITED":
      return text.errRateLimited;
    case "NOT_FOUND":
      return text.errEventNotFound;
    default:
      return text.errGeneric;
  }
}

/**
 * Due-date label for a pending task, from the backend's `daysUntil` (UTC days, same rule as "overdue").
 */
export function dueLabel(daysUntil, text) {
  if (daysUntil === null || daysUntil === undefined) return text.noDueDate;
  if (daysUntil < 0) return text.overdueBy(Math.abs(daysUntil));
  if (daysUntil === 0) return text.dueToday;
  if (daysUntil === 1) return text.dueTomorrow;
  return text.dueIn(daysUntil);
}

/**
 * Countdown label for an event, using the same day rule as the Events page cards.
 */
export function countdownLabel(isoDate, text) {
  const days = daysUntil(isoDate);
  if (days === null) return "";
  if (days <= 0) return text.countdownToday;
  if (days === 1) return text.countdownTomorrow;
  return text.countdownDays(days);
}
