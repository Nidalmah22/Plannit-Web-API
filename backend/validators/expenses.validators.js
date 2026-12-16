// validators/expenses.validators.js
// Input rules for the Expenses API. Unknown fields are stripped automatically.

const { z } = require("zod");
const { moneySchema, idSchema } = require("./budget.validators");

// Approved category codes, stored as plain strings in Expense.category
const EXPENSE_CATEGORIES = [
  "VENUE",
  "CATERING",
  "DECORATION",
  "PHOTOGRAPHY",
  "ATTIRE",
  "ENTERTAINMENT",
  "INVITATIONS",
  "TRANSPORT",
  "OTHER",
];

const titleSchema = z
  .string({ error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(120, "Title must be at most 120 characters");

const categorySchema = z.enum(EXPENSE_CATEGORIES, {
  error: `Category must be one of: ${EXPENSE_CATEGORIES.join(", ")}`,
});

const isPaidSchema = z.boolean({ error: "isPaid must be true or false" });

// /api/events/:eventId/expenses
const expenseListParamsSchema = z.object({
  eventId: idSchema("event id"),
});

// /api/events/:eventId/expenses/:expenseId
const expenseParamsSchema = z.object({
  eventId: idSchema("event id"),
  expenseId: idSchema("expense id"),
});

// GET /api/events/:eventId/expenses?isPaid=true|false&category=
const listExpensesQuerySchema = z.object({
  isPaid: z
    .enum(["true", "false"], { error: "isPaid must be 'true' or 'false'" })
    .transform((value) => value === "true")
    .optional(),
  category: categorySchema.optional(),
});

// POST /api/events/:eventId/expenses
const createExpenseSchema = z.object({
  title: titleSchema,
  amount: moneySchema({ label: "Amount", allowZero: false }),
  category: categorySchema.default("OTHER"),
  isPaid: isPaidSchema.default(false),
});

// PATCH /api/events/:eventId/expenses/:expenseId (any subset, at least one field)
const updateExpenseSchema = z
  .object({
    title: titleSchema.optional(),
    amount: moneySchema({ label: "Amount", allowZero: false }).optional(),
    category: categorySchema.optional(),
    isPaid: isPaidSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  EXPENSE_CATEGORIES,
  expenseListParamsSchema,
  expenseParamsSchema,
  listExpensesQuerySchema,
  createExpenseSchema,
  updateExpenseSchema,
};
