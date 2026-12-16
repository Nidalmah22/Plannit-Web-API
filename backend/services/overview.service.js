// services/overview.service.js
// GET /api/events/:eventId/overview
// One request that gives the Event Details "Overview" tab everything it needs.
// Kept in its own file because budget/tasks/guests services already import events.service
// (putting this there would create a circular import).

const { prisma } = require("../lib/prisma");
const { ensureEventOwned, getEvent } = require("./events.service");
const { buildBudgetSummary, toDecimal, toMoneyString } = require("./budget.service");
const { buildTaskSummary } = require("./tasks.service");
const { buildGuestSummary } = require("./guests.service");
const { startOfTodayUtc, daysUntilUtc } = require("../utils/dates");

const UPCOMING_TASKS_LIMIT = 3;
const RECENT_EXPENSES_LIMIT = 3;

const upcomingTaskSelect = {
  id: true,
  title: true,
  priority: true,
  dueDate: true,
  isCompleted: true,
  createdAt: true,
};

const recentExpenseSelect = {
  id: true,
  title: true,
  amount: true,
  category: true,
  isPaid: true,
  date: true,
  createdAt: true,
};

/**
 * @returns {Promise<{
 *   event: object, budget: object, tasks: object, guests: object,
 *   upcomingTasks: object[], recentExpenses: object[], daysUntil: number|null
 * }>}
 */
async function getEventOverview(userId, eventId) {
  // Ownership first: the summaries below assume the event belongs to the user
  await ensureEventOwned(userId, eventId);

  const today = startOfTodayUtc();

  const [event, budget, tasks, guests, upcomingTasks, recentExpenses] = await Promise.all([
    getEvent(userId, eventId),
    buildBudgetSummary(eventId),
    buildTaskSummary(eventId),
    buildGuestSummary(eventId),
    // Next pending tasks: earliest due date first (no date last), then highest priority
    prisma.task.findMany({
      where: { eventId, isCompleted: false },
      select: upcomingTaskSelect,
      orderBy: [
        { dueDate: { sort: "asc", nulls: "last" } },
        { priority: "desc" },
        { createdAt: "desc" },
        { id: "desc" },
      ],
      take: UPCOMING_TASKS_LIMIT,
    }),
    prisma.expense.findMany({
      where: { eventId },
      select: recentExpenseSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: RECENT_EXPENSES_LIMIT,
    }),
  ]);

  return {
    event,
    budget,
    tasks,
    guests,
    upcomingTasks: upcomingTasks.map((task) => ({
      ...task,
      isOverdue: Boolean(task.dueDate) && task.dueDate < today,
      daysUntil: daysUntilUtc(task.dueDate),
    })),
    recentExpenses: recentExpenses.map((expense) => ({
      ...expense,
      amount: toMoneyString(toDecimal(expense.amount)),
    })),
    daysUntil: daysUntilUtc(event.date),
  };
}

module.exports = { getEventOverview };
