// controllers/budget.controller.js
// HTTP layer for an event's budget. req.user.id comes from the verified JWT.

const budgetService = require("../services/budget.service");
const { sendSuccess } = require("../utils/response");

// GET /api/events/:eventId/budget
async function getBudget(req, res) {
  const result = await budgetService.getBudget(req.user.id, req.validated.params.eventId);
  return sendSuccess(res, result);
}

// PUT /api/events/:eventId/budget
async function setBudget(req, res) {
  const result = await budgetService.setBudget(
    req.user.id,
    req.validated.params.eventId,
    req.validated.body
  );
  return sendSuccess(res, result, { message: "Budget saved" });
}

module.exports = { getBudget, setBudget };
