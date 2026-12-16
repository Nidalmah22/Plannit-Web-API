// controllers/expenses.controller.js
// HTTP layer for an event's expenses. req.user.id comes from the verified JWT.

const expensesService = require("../services/expenses.service");
const { sendSuccess, sendCreated } = require("../utils/response");

// GET /api/events/:eventId/expenses
async function list(req, res) {
  const result = await expensesService.listExpenses(
    req.user.id,
    req.validated.params.eventId,
    req.validated.query
  );
  return sendSuccess(res, result);
}

// POST /api/events/:eventId/expenses
async function create(req, res) {
  const result = await expensesService.createExpense(
    req.user.id,
    req.validated.params.eventId,
    req.validated.body
  );
  return sendCreated(res, result, { message: "Expense added" });
}

// PATCH /api/events/:eventId/expenses/:expenseId
async function update(req, res) {
  const { eventId, expenseId } = req.validated.params;
  const result = await expensesService.updateExpense(req.user.id, eventId, expenseId, req.validated.body);
  return sendSuccess(res, result, { message: "Expense updated" });
}

// DELETE /api/events/:eventId/expenses/:expenseId
// Returns 200 with the updated summary (instead of 204) so the screen can refresh its totals.
async function remove(req, res) {
  const { eventId, expenseId } = req.validated.params;
  const result = await expensesService.deleteExpense(req.user.id, eventId, expenseId);
  return sendSuccess(res, result, { message: "Expense deleted" });
}

module.exports = { list, create, update, remove };
