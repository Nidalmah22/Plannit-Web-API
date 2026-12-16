// validators/events.validators.js
// Input rules for the Events API (used with the validate middleware).
// Unknown fields are stripped automatically.

const { z } = require("zod");

// Must match the EventType enum in prisma/schema.prisma
const EVENT_TYPES = ["WEDDING", "ENGAGEMENT", "GRADUATION", "BIRTHDAY", "OTHER"];

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

// ---- Field schemas ----

const titleSchema = z
  .string({ error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(120, "Title must be at most 120 characters");

const eventTypeSchema = z.enum(EVENT_TYPES, {
  error: `Event type must be one of: ${EVENT_TYPES.join(", ")}`,
});

// Accepts "YYYY-MM-DD" (what <input type="date"> sends) and stores it as UTC midnight.
const eventDateSchema = z
  .string({ error: "Date must be a string in YYYY-MM-DD format" })
  .trim()
  .regex(DATE_ONLY_RE, "Date must be in YYYY-MM-DD format")
  .transform((value, ctx) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    // Rejects impossible dates such as 2027-02-30
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      ctx.addIssue({ code: "custom", message: "Date is not a valid calendar date" });
      return z.NEVER;
    }
    const year = date.getUTCFullYear();
    if (year < MIN_YEAR || year > MAX_YEAR) {
      ctx.addIssue({ code: "custom", message: `Year must be between ${MIN_YEAR} and ${MAX_YEAR}` });
      return z.NEVER;
    }
    return date;
  });

// Empty text becomes null (clears the location)
const locationSchema = z
  .string({ error: "Location must be text" })
  .trim()
  .max(200, "Location must be at most 200 characters")
  .transform((value) => (value === "" ? null : value));

// ---- Request schemas ----

// :eventId in the URL (Prisma cuid ids)
const eventIdParamSchema = z.object({
  eventId: z
    .string({ error: "Event id is required" })
    .regex(/^[A-Za-z0-9_-]{1,50}$/, "Invalid event id"),
});

// POST /api/events
const createEventSchema = z.object({
  title: titleSchema,
  eventType: eventTypeSchema,
  date: eventDateSchema.nullable().optional(),
  location: locationSchema.nullable().optional(),
});

// PATCH /api/events/:eventId  (any subset of the create fields, at least one)
const updateEventSchema = z
  .object({
    title: titleSchema.optional(),
    eventType: eventTypeSchema.optional(),
    date: eventDateSchema.nullable().optional(),
    location: locationSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

// GET /api/events?type=&when=&search=&page=&limit=
const listEventsQuerySchema = z.object({
  type: eventTypeSchema.optional(),
  when: z
    .enum(["upcoming", "past"], { error: "when must be 'upcoming' or 'past'" })
    .optional(),
  search: z
    .string()
    .trim()
    .max(100, "Search must be at most 100 characters")
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  page: z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1),
  limit: z.coerce
    .number()
    .int("limit must be a whole number")
    .min(1, "limit must be at least 1")
    .max(100, "limit must be at most 100")
    .default(20),
});

module.exports = {
  EVENT_TYPES,
  eventDateSchema,
  eventIdParamSchema,
  createEventSchema,
  updateEventSchema,
  listEventsQuerySchema,
};  