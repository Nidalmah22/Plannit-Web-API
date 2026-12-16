
// routes/expenses.routes.js
// Expense routes, mounted at /api/events/:eventId/expenses (see routes/index.js).
// mergeParams: true makes :eventId from the mount path available in req.params.

const express = require("express");
const expensesController = require("../controllers/expenses.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const {
  expenseListParamsSchema,
  expenseParamsSchema,
  listExpensesQuerySchema,
  createExpenseSchema,
  updateExpenseSchema,
} = require("../validators/expenses.validators");

const router = express.Router({ mergeParams: true });

router.use(requireAuth);

// GET /api/events/:eventId/expenses?isPaid=true|false&category=
router.get(
  "/",
  validate({ params: expenseListParamsSchema, query: listExpensesQuerySchema }),
  expensesController.list
);

// POST /api/events/:eventId/expenses
router.post(
  "/",
  validate({ params: expenseListParamsSchema, body: createExpenseSchema }),
  expensesController.create
);

// PATCH /api/events/:eventId/expenses/:expenseId
router.patch(
  "/:expenseId",
  validate({ params: expenseParamsSchema, body: updateExpenseSchema }),
  expensesController.update
);

// DELETE /api/events/:eventId/expenses/:expenseId
router.delete("/:expenseId", validate({ params: expenseParamsSchema }), expensesController.remove);

module.exports = router;
