// services/budget.service.js
// Budget logic and the shared budget summary.
// All money math uses Prisma.Decimal (exact decimal arithmetic), never JavaScript floats.
// Amounts are returned as strings with 2 decimals, e.g. "4350.50".

const { Prisma } = require("@prisma/client");
const { prisma } = require("../lib/prisma");
const { ensureEventOwned } = require("./events.service");
const { DEFAULT_CURRENCY } = require("../validators/budget.validators");

// Budget has no timestamps in the schema, so only these fields are read.
const budgetSelect = {
  id: true,
  totalAmount: true,
  currency: true,
};

const toDecimal = (value) => new Prisma.Decimal(value ?? 0);
const toMoneyString = (decimal) => decimal.toFixed(2);

function formatBudget(budget) {
  if (!budget) return null;
  return {
    id: budget.id,
    totalAmount: toMoneyString(toDecimal(budget.totalAmount)),
    currency: budget.currency,
  };
}

/**
 * Totals for one event. Sums are calculated by PostgreSQL (aggregate),
 * then combined with Decimal arithmetic.
 * Call only AFTER the event's ownership has been checked.
 */
async function buildBudgetSummary(eventId, db = prisma) {
  const [budget, allExpenses, paidExpenses] = await Promise.all([
    db.budget.findUnique({ where: { eventId }, select: budgetSelect }),
    db.expense.aggregate({
      where: { eventId },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.expense.aggregate({
      where: { eventId, isPaid: true },
      _sum: { amount: true },
    }),
  ]);

  const totalExpenses = toDecimal(allExpenses._sum.amount);
  const totalPaid = toDecimal(paidExpenses._sum.amount);
  const totalUnpaid = totalExpenses.minus(totalPaid);

  let totalBudget = null;
  let remaining = null;
  let percentUsed = null;
  let isOverBudget = false;

  if (budget) {
    const budgetAmount = toDecimal(budget.totalAmount);
    const remainingDecimal = budgetAmount.minus(totalExpenses);

    totalBudget = toMoneyString(budgetAmount);
    remaining = toMoneyString(remainingDecimal);
    isOverBudget = remainingDecimal.lessThan(0);

    if (budgetAmount.greaterThan(0)) {
      percentUsed = Number(
        totalExpenses.dividedBy(budgetAmount).times(100).toDecimalPlaces(2).toString()
      );
    } else {
      // A zero budget: 0% if nothing is spent, otherwise "over budget" with no percentage
      percentUsed = totalExpenses.isZero() ? 0 : null;
    }
  }

  return {
    currency: budget ? budget.currency : DEFAULT_CURRENCY,
    totalBudget,
    totalExpenses: toMoneyString(totalExpenses),
    totalPaid: toMoneyString(totalPaid),
    totalUnpaid: toMoneyString(totalUnpaid),
    remaining,
    percentUsed,
    isOverBudget,
    expenseCount: allExpenses._count._all,
  };
}

// GET /api/events/:eventId/budget
async function getBudget(userId, eventId) {
  await ensureEventOwned(userId, eventId);

  const budget = await prisma.budget.findUnique({
    where: { eventId },
    select: budgetSelect,
  });
  const summary = await buildBudgetSummary(eventId);

  return { budget: formatBudget(budget), summary };
}

/**
 * PUT /api/events/:eventId/budget - create the budget or update the existing one.
 * @param {{ totalAmount: string, currency?: string }} data - totalAmount is a validated decimal string
 */
async function setBudget(userId, eventId, { totalAmount, currency }) {
  await ensureEventOwned(userId, eventId);

  const updateData = { totalAmount };
  if (currency) updateData.currency = currency;

  const budget = await prisma.budget.upsert({
    where: { eventId },
    create: {
      eventId,
      totalAmount,
      currency: currency || DEFAULT_CURRENCY,
    },
    update: updateData,
    select: budgetSelect,
  });
  const summary = await buildBudgetSummary(eventId);

  return { budget: formatBudget(budget), summary };
}

module.exports = {
  getBudget,
  setBudget,
  buildBudgetSummary,
  toDecimal,
  toMoneyString,
};
