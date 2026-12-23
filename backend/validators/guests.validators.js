// validators/guests.validators.js
// Input rules for the Guests API. Unknown fields are stripped automatically.
// Reuses the shared id rule from budget.validators.js.

const { z } = require("zod");
const { idSchema } = require("./budget.validators");

// Must match the RsvpStatus enum in prisma/schema.prisma
const RSVP_STATUSES = ["PENDING", "ACCEPTED", "DECLINED"];
const DEFAULT_RSVP_STATUS = "PENDING";
const MAX_PLUS_ONES = 20;

const nameSchema = z
  .string({ error: "Name is required" })
  .trim()
  .min(1, "Name is required")
  .max(100, "Name must be at most 100 characters");

// Optional email: trimmed and lower-cased; empty text becomes null (clears it)
const emailSchema = z
  .string({ error: "Email must be text" })
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!z.email().safeParse(value).success) {
      ctx.addIssue({ code: "custom", message: "Please enter a valid email address" });
      return z.NEVER;
    }
    return value;
  });

// Optional phone: digits, spaces, +, -, ( ); empty text becomes null (clears it)
const phoneSchema = z
  .string({ error: "Phone must be text" })
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const cleaned = value.replace(/\s+/g, " ");
    if (!/^[0-9+\-() ]{3,30}$/.test(cleaned) || !/\d/.test(cleaned)) {
      ctx.addIssue({
        code: "custom",
        message: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters",
      });
      return z.NEVER;
    }
    return cleaned;
  });

const plusOnesSchema = z
  .number({ error: "plusOnes must be a number" })
  .int("plusOnes must be a whole number")
  .min(0, "plusOnes cannot be negative")
  .max(MAX_PLUS_ONES, `plusOnes must be at most ${MAX_PLUS_ONES}`);

const rsvpStatusSchema = z.enum(RSVP_STATUSES, {
  error: `RSVP status must be one of: ${RSVP_STATUSES.join(", ")}`,
});

// /api/events/:eventId/guests
const guestListParamsSchema = z.object({
  eventId: idSchema("event id"),
});

// /api/events/:eventId/guests/:guestId
const guestParamsSchema = z.object({
  eventId: idSchema("event id"),
  guestId: idSchema("guest id"),
});

// GET /api/events/:eventId/guests?rsvp=PENDING|ACCEPTED|DECLINED&search=
const listGuestsQuerySchema = z.object({
  rsvp: rsvpStatusSchema.optional(),
  search: z
    .string()
    .trim()
    .max(100, "Search must be at most 100 characters")
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
});

// POST /api/events/:eventId/guests
const createGuestSchema = z.object({
  name: nameSchema,
  email: emailSchema.nullable().optional(),
  phone: phoneSchema.nullable().optional(),
  plusOnes: plusOnesSchema.default(0),
  rsvpStatus: rsvpStatusSchema.default(DEFAULT_RSVP_STATUS),
});

// PATCH /api/events/:eventId/guests/:guestId (any subset, at least one field)
const updateGuestSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.nullable().optional(),
    phone: phoneSchema.nullable().optional(),
    plusOnes: plusOnesSchema.optional(),
    rsvpStatus: rsvpStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  RSVP_STATUSES,
  DEFAULT_RSVP_STATUS,
  MAX_PLUS_ONES,
  guestListParamsSchema,
  guestParamsSchema,
  listGuestsQuerySchema,
  createGuestSchema,
  updateGuestSchema,
  // Reused by validators/provider.validators.js (listing contact details)
  optionalEmailSchema: emailSchema,
  optionalPhoneSchema: phoneSchema,
};