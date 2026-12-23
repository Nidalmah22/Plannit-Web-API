// validators/booking.validators.js
// Input rules for booking requests (customer: /api/bookings, provider: /api/provider/bookings).
//
// Security notes:
// - Unknown fields are stripped: "status", "customerId", "providerProfileId", "providerName",
//   "respondedAt" or listing snapshots sent by a client are ignored. The customer comes from
//   the session, the provider is derived from the listing on the server, and the status only
//   changes through the cancel / accept / decline endpoints.

const { z } = require("zod");
const { idSchema } = require("./budget.validators");
const { eventDateSchema } = require("./events.validators");
const { optionalPhoneSchema } = require("./guests.validators");
const { daysUntilUtc } = require("../utils/dates");

// Must match enum BookingStatus in prisma/schema.prisma
const BOOKING_STATUSES = ["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"];

const BOOKING_LIMITS = Object.freeze({
  GUESTS_MIN: 1,
  GUESTS_MAX: 100000,
  MESSAGE_MIN: 2,
  MESSAGE_MAX: 1000,
  RESPONSE_MAX: 1000,
  // How far ahead an event can be booked
  MAX_DAYS_AHEAD: 3 * 366,
});

// "YYYY-MM-DD", today (UTC) or later, at most MAX_DAYS_AHEAD days ahead
const bookingDateSchema = eventDateSchema.superRefine((date, ctx) => {
  const days = daysUntilUtc(date);
  if (days < 0) {
    ctx.addIssue({ code: "custom", message: "Event date cannot be in the past" });
  } else if (days > BOOKING_LIMITS.MAX_DAYS_AHEAD) {
    ctx.addIssue({ code: "custom", message: "Event date is too far in the future" });
  }
});

const guestCountSchema = z
  .number({ error: "Guest count must be a whole number" })
  .int("Guest count must be a whole number")
  .min(BOOKING_LIMITS.GUESTS_MIN, `Guest count must be at least ${BOOKING_LIMITS.GUESTS_MIN}`)
  .max(BOOKING_LIMITS.GUESTS_MAX, `Guest count must be at most ${BOOKING_LIMITS.GUESTS_MAX}`);

const messageSchema = z
  .string({ error: "Message is required" })
  .trim()
  .min(BOOKING_LIMITS.MESSAGE_MIN, `Message must be at least ${BOOKING_LIMITS.MESSAGE_MIN} characters`)
  .max(BOOKING_LIMITS.MESSAGE_MAX, `Message must be at most ${BOOKING_LIMITS.MESSAGE_MAX} characters`);

// Optional provider reply; empty text means no reply
const providerResponseSchema = z
  .string({ error: "Response must be text" })
  .trim()
  .max(BOOKING_LIMITS.RESPONSE_MAX, `Response must be at most ${BOOKING_LIMITS.RESPONSE_MAX} characters`)
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .optional();

const paginationShape = {
  status: z
    .enum(BOOKING_STATUSES, { error: `Status must be one of: ${BOOKING_STATUSES.join(", ")}` })
    .optional(),
  page: z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1),
  limit: z.coerce
    .number()
    .int("limit must be a whole number")
    .min(1, "limit must be at least 1")
    .max(50, "limit must be at most 50")
    .default(20),
};

// POST /api/bookings
const createBookingSchema = z.object({
  listingId: idSchema("listing id"),
  eventDate: bookingDateSchema,
  guestCount: guestCountSchema,
  message: messageSchema,
  contactPhone: optionalPhoneSchema.nullable().optional(),
});

// :bookingId
const bookingParamsSchema = z.object({
  bookingId: idSchema("booking id"),
});

// GET /api/bookings and GET /api/provider/bookings
const listBookingsQuerySchema = z.object(paginationShape);

// POST /api/provider/bookings/:bookingId/accept|decline
const respondBookingSchema = z.object({
  response: providerResponseSchema,
});

module.exports = {
  BOOKING_STATUSES,
  BOOKING_LIMITS,
  createBookingSchema,
  bookingParamsSchema,
  listBookingsQuerySchema,
  respondBookingSchema,
};
