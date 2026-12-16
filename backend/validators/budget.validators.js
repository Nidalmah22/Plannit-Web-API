// validators/budget.validators.js
// Input rules for the Budget API, plus the shared money and currency rules
// (also used by validators/expenses.validators.js).

const { z } = require("zod");

// Allowed currencies (approved list). New budgets default to JOD.
const CURRENCIES = ["JOD", "USD", "EUR", "SAR", "AED"];
const DEFAULT_CURRENCY = "JOD";

// Max value that fits Decimal(12,2): 10 digits before the point, 2 after.
const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;
const ZERO_RE = /^0+(\.0+)?$/;

/**
 * Money amount: accepts a number (1500.5) or a numeric string ("1500.50").
 * Returns a plain decimal STRING so Prisma stores it as an exact Decimal
 * (no floating-point rounding).
 */
function moneySchema({ label, allowZero }) {
  return z
    .union([z.string(), z.number()], { error: `${label} must be a number` })
    .transform((value, ctx) => {
      const text =
        typeof value === "number" ? (Number.isFinite(value) ? String(value) : "") : value.trim();

      if (!MONEY_RE.test(text)) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a positive number with at most 2 decimal places (max 9999999999.99)`,
        });
        return z.NEVER;
      }
      if (!allowZero && ZERO_RE.test(text)) {
        ctx.addIssue({ code: "custom", message: `${label} must be greater than 0` });
        return z.NEVER;
      }
      return text;
    });
}

const currencySchema = z.enum(CURRENCIES, {
  error: `Currency must be one of: ${CURRENCIES.join(", ")}`,
});

// Prisma cuid ids in the URL
const idSchema = (label) =>
  z.string({ error: `${label} is required` }).regex(/^[A-Za-z0-9_-]{1,50}$/, `Invalid ${label}`);

// :eventId (budget routes are mounted at /api/events/:eventId/budget)
const budgetParamsSchema = z.object({
  eventId: idSchema("event id"),
});

// PUT /api/events/:eventId/budget
// currency is optional: a new budget uses JOD, an existing one keeps its currency.
const setBudgetSchema = z.object({
  totalAmount: moneySchema({ label: "Total amount", allowZero: true }),
  currency: currencySchema.optional(),
});

module.exports = {
  CURRENCIES,
  DEFAULT_CURRENCY,
  moneySchema,
  currencySchema,
  idSchema,
  budgetParamsSchema,
  setBudgetSchema,
};
