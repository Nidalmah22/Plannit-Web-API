// services/expenses.service.js
// Expense logic. Every function first checks that the event belongs to the user,
// and expenses are always looked up by BOTH expenseId and eventId,
// so an expense from another event (or another user) is "not found" (404).
// Every change returns the updated budget summary.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { ensureEventOwned } = require("./events.service");
const { buildBudgetSummary, toDecimal, toMoneyString } = require("./budget.service");

// Fields returned for an expense
const expenseSelect = {
  id: true,
  title: true,
  amount: true,
  category: true,
  isPaid: true,
  createdAt: true,
  updatedAt: true,
};

function formatExpense(expense) {
  return {
    ...expense,
    amount: toMoneyString(toDecimal(expense.amount)),
  };
}

async function findExpenseOrThrow(eventId, expenseId) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, eventId },
    select: { id: true },
  });
  if (!expense) {
    throw ApiError.notFound("Expense not found");
  }
  return expense;
}

// GET /api/events/:eventId/expenses?isPaid=&category=
// The summary always covers ALL expenses of the event (filters only affect the list).
async function listExpenses(userId, eventId, { isPaid, category } = {}) {
  await ensureEventOwned(userId, eventId);

  const where = { eventId };
  if (typeof isPaid === "boolean") where.isPaid = isPaid;
  if (category) where.category = category;

  const [expenses, summary] = await Promise.all([
    prisma.expense.findMany({
      where,
      select: expenseSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    buildBudgetSummary(eventId),
  ]);

  return { expenses: expenses.map(formatExpense), summary };
}

/**
 * POST /api/events/:eventId/expenses
 * @param {{ title: string, amount: string, category: string, isPaid: boolean }} data
 */
async function createExpense(userId, eventId, data) {
  await ensureEventOwned(userId, eventId);

  const expense = await prisma.expense.create({
    data: {
      eventId,
      title: data.title,
      amount: data.amount,
      category: data.category,
      isPaid: data.isPaid,
    },
    select: expenseSelect,
  });
  const summary = await buildBudgetSummary(eventId);

  return { expense: formatExpense(expense), summary };
}

// PATCH /api/events/:eventId/expenses/:expenseId
async function updateExpense(userId, eventId, expenseId, data) {
  await ensureEventOwned(userId, eventId);
  await findExpenseOrThrow(eventId, expenseId);

  const expense = await prisma.expense.update({
    where: { id: expenseId },
    data,
    select: expenseSelect,
  });
  const summary = await buildBudgetSummary(eventId);

  return { expense: formatExpense(expense), summary };
}

// DELETE /api/events/:eventId/expenses/:expenseId
async function deleteExpense(userId, eventId, expenseId) {
  await ensureEventOwned(userId, eventId);
  await findExpenseOrThrow(eventId, expenseId);

  await prisma.expense.delete({ where: { id: expenseId } });
  const summary = await buildBudgetSummary(eventId);

  return { summary };
}

module.exports = {
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
};
