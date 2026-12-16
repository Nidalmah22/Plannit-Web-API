// services/dashboard.service.js
// GET /api/dashboard
// Planning statistics across ALL events of the logged-in user.
// Every query is limited to the user's events (event.userId), so other users' data is never counted.
// Money is totalled per currency and never added across currencies.

const { prisma } = require("../lib/prisma");
const { toDecimal, toMoneyString } = require("./budget.service");
const { DEFAULT_CURRENCY } = require("../validators/budget.validators");
const { startOfTodayUtc, daysUntilUtc } = require("../utils/dates");

const UPCOMING_EVENTS_LIMIT = 3;
const DUE_TASKS_LIMIT = 5;

const dashboardEventSelect = {
  id: true,
  title: true,
  eventType: true,
  date: true,
  location: true,
};

// ---- Events ----
async function buildEventStats(userId, today) {
  const [total, upcoming, past, upcomingEvents] = await Promise.all([
    prisma.event.count({ where: { userId } }),
    prisma.event.count({ where: { userId, date: { gte: today } } }),
    prisma.event.count({ where: { userId, date: { lt: today } } }),
    prisma.event.findMany({
      where: { userId, date: { gte: today } },
      select: dashboardEventSelect,
      orderBy: [{ date: "asc" }, { createdAt: "desc" }, { id: "desc" }],
      take: UPCOMING_EVENTS_LIMIT,
    }),
  ]);

  const withDays = upcomingEvents.map((event) => ({ ...event, daysUntil: daysUntilUtc(event.date) }));

  return {
    stats: {
      total,
      upcoming, // dated events from today on
      past,
      undated: total - upcoming - past,
      next: withDays[0] || null,
    },
    upcomingEvents: withDays,
  };
}

// ---- Tasks ----
async function buildTaskStats(userId, today) {
  const scope = { event: { userId } };

  const [total, completed, overdue, dueTasks] = await Promise.all([
    prisma.task.count({ where: scope }),
    prisma.task.count({ where: { ...scope, isCompleted: true } }),
    prisma.task.count({ where: { ...scope, isCompleted: false, dueDate: { lt: today } } }),
    // Pending tasks with a due date, earliest first (overdue ones come first)
    prisma.task.findMany({
      where: { ...scope, isCompleted: false, dueDate: { not: null } },
      select: {
        id: true,
        title: true,
        priority: true,
        dueDate: true,
        event: { select: { id: true, title: true } },
      },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: DUE_TASKS_LIMIT,
    }),
  ]);

  return {
    stats: {
      total,
      completed,
      pending: total - completed,
      overdue,
      percentCompleted: total > 0 ? Math.round((completed / total) * 100) : 0,
    },
    dueTasks: dueTasks.map((task) => ({
      ...task,
      isOverdue: task.dueDate < today,
      daysUntil: daysUntilUtc(task.dueDate),
    })),
  };
}

// ---- Guests (same formulas as guests.service buildGuestSummary, across all events) ----
async function buildGuestStats(userId) {
  const groups = await prisma.guest.groupBy({
    by: ["rsvpStatus"],
    where: { event: { userId } },
    _count: { _all: true },
    _sum: { plusOnes: true },
  });

  const byStatus = { PENDING: 0, ACCEPTED: 0, DECLINED: 0 };
  let acceptedPlusOnes = 0;
  let totalPlusOnes = 0;

  for (const group of groups) {
    const count = group._count._all;
    const plusOnes = group._sum.plusOnes || 0;
    if (group.rsvpStatus in byStatus) byStatus[group.rsvpStatus] += count;
    totalPlusOnes += plusOnes;
    if (group.rsvpStatus === "ACCEPTED") acceptedPlusOnes += plusOnes;
  }

  const total = byStatus.PENDING + byStatus.ACCEPTED + byStatus.DECLINED;
  const responded = byStatus.ACCEPTED + byStatus.DECLINED;

  return {
    total,
    accepted: byStatus.ACCEPTED,
    pending: byStatus.PENDING,
    declined: byStatus.DECLINED,
    acceptedPlusOnes,
    totalPlusOnes,
    expectedAttendees: byStatus.ACCEPTED + acceptedPlusOnes,
    responseRate: total > 0 ? Math.round((responded / total) * 100) : 0,
  };
}

// ---- Budget, grouped by currency ----
// An event's expenses belong to its budget's currency. An event with expenses but no budget
// uses the default currency (same rule as buildBudgetSummary) and is reported separately
// as "unbudgetedExpenses", so it never distorts remaining/percentUsed.
async function buildBudgetStats(userId) {
  const scope = { event: { userId } };

  const [budgets, expenseSums, paidSums] = await Promise.all([
    prisma.budget.findMany({ where: scope, select: { eventId: true, totalAmount: true, currency: true } }),
    prisma.expense.groupBy({ by: ["eventId"], where: scope, _sum: { amount: true }, _count: { _all: true } }),
    prisma.expense.groupBy({ by: ["eventId"], where: { ...scope, isPaid: true }, _sum: { amount: true } }),
  ]);

  const budgetByEvent = new Map(budgets.map((budget) => [budget.eventId, budget]));
  const paidByEvent = new Map(paidSums.map((row) => [row.eventId, toDecimal(row._sum.amount)]));
  const totals = new Map();

  const bucket = (currency) => {
    if (!totals.has(currency)) {
      totals.set(currency, {
        currency,
        eventsWithBudget: 0,
        totalBudget: toDecimal(0),
        budgetedExpenses: toDecimal(0),
        unbudgetedExpenses: toDecimal(0),
        totalExpenses: toDecimal(0),
        totalPaid: toDecimal(0),
        expenseCount: 0,
      });
    }
    return totals.get(currency);
  };

  for (const budget of budgets) {
    const row = bucket(budget.currency);
    row.eventsWithBudget += 1;
    row.totalBudget = row.totalBudget.plus(toDecimal(budget.totalAmount));
  }

  for (const sum of expenseSums) {
    const budget = budgetByEvent.get(sum.eventId);
    const row = bucket(budget ? budget.currency : DEFAULT_CURRENCY);
    const amount = toDecimal(sum._sum.amount);
    row.totalExpenses = row.totalExpenses.plus(amount);
    row.totalPaid = row.totalPaid.plus(paidByEvent.get(sum.eventId) || toDecimal(0));
    row.expenseCount += sum._count._all;
    if (budget) row.budgetedExpenses = row.budgetedExpenses.plus(amount);
    else row.unbudgetedExpenses = row.unbudgetedExpenses.plus(amount);
  }

  const byCurrency = [...totals.values()]
    .map((row) => {
      const remaining = row.totalBudget.minus(row.budgetedExpenses);
      let percentUsed = null;
      if (row.totalBudget.greaterThan(0)) {
        percentUsed = Number(
          row.budgetedExpenses.dividedBy(row.totalBudget).times(100).toDecimalPlaces(2).toString()
        );
      } else if (row.eventsWithBudget > 0 && row.budgetedExpenses.isZero()) {
        percentUsed = 0;
      }

      return {
        currency: row.currency,
        eventsWithBudget: row.eventsWithBudget,
        totalBudget: toMoneyString(row.totalBudget),
        totalExpenses: toMoneyString(row.totalExpenses),
        budgetedExpenses: toMoneyString(row.budgetedExpenses),
        unbudgetedExpenses: toMoneyString(row.unbudgetedExpenses),
        totalPaid: toMoneyString(row.totalPaid),
        totalUnpaid: toMoneyString(row.totalExpenses.minus(row.totalPaid)),
        remaining: row.eventsWithBudget > 0 ? toMoneyString(remaining) : null,
        percentUsed,
        isOverBudget: row.eventsWithBudget > 0 && remaining.lessThan(0),
        expenseCount: row.expenseCount,
      };
    })
    .sort((a, b) => a.currency.localeCompare(b.currency));

  return { byCurrency };
}

async function getDashboard(userId) {
  const today = startOfTodayUtc();

  const [events, tasks, guests, budget] = await Promise.all([
    buildEventStats(userId, today),
    buildTaskStats(userId, today),
    buildGuestStats(userId),
    buildBudgetStats(userId),
  ]);

  return {
    events: events.stats,
    tasks: tasks.stats,
    guests,
    budget,
    upcomingEvents: events.upcomingEvents,
    dueTasks: tasks.dueTasks,
  };
}

module.exports = { getDashboard };
