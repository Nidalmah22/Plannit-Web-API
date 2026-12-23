// validators/admin.validators.js
// Input rules for the admin API (/api/admin/...). Unknown fields are stripped.

const { z } = require("zod");
const { idSchema } = require("./budget.validators");
const { LISTING_STATUSES } = require("./provider.validators");
const { businessNameSchema } = require("./auth.validators");

const REJECTION_REASON_MIN = 10;
const REJECTION_REASON_MAX = 1000;

const adminListingParamsSchema = z.object({
  listingId: idSchema("listing id"),
});

const pageSchema = z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1);
const limitSchema = z.coerce
  .number()
  .int("limit must be a whole number")
  .min(1, "limit must be at least 1")
  .max(100, "limit must be at most 100")
  .default(20);

// Free-text search; empty means no search
const searchSchema = (label = "Search") =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(100, `${label} must be at most 100 characters`)
    .optional()
    .transform((value) => value || undefined);

// GET /api/admin/listings?status=PENDING&q=&categoryId=&city=&providerId=&page=&limit=
// status defaults to PENDING (the review queue); "ALL" lists every status.
const ADMIN_LISTING_STATUS_FILTERS = [...LISTING_STATUSES, "ALL"];
const adminListingsQuerySchema = z.object({
  status: z
    .enum(ADMIN_LISTING_STATUS_FILTERS, { error: `Status must be one of: ${ADMIN_LISTING_STATUS_FILTERS.join(", ")}` })
    .default("PENDING"),
  q: searchSchema(),
  categoryId: idSchema("category id").optional(),
  city: searchSchema("City"),
  providerId: idSchema("provider id").optional(),
  page: pageSchema,
  limit: limitSchema,
});

// The listing version the admin was looking at: its "updatedAt" exactly as the API returned
// it. A decision is refused (409) if the listing changed since, so an admin never approves
// or rejects content they have not seen.
const expectedUpdatedAtSchema = z
  .string({ error: "expectedUpdatedAt (the version of the listing you reviewed) is required" })
  .trim()
  .refine((value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) && !Number.isNaN(Date.parse(value)), {
    message: "expectedUpdatedAt must be the listing's updatedAt timestamp (ISO 8601, UTC)",
  })
  .transform((value) => new Date(value));

// POST /api/admin/listings/:listingId/approve
const approveListingSchema = z.object({
  expectedUpdatedAt: expectedUpdatedAtSchema,
});

// POST /api/admin/listings/:listingId/reject
const rejectListingSchema = z.object({
  expectedUpdatedAt: expectedUpdatedAtSchema,
  reason: z
    .string({ error: "A rejection reason is required" })
    .trim()
    .min(REJECTION_REASON_MIN, `The rejection reason must be at least ${REJECTION_REASON_MIN} characters`)
    .max(REJECTION_REASON_MAX, `The rejection reason must be at most ${REJECTION_REASON_MAX} characters`),
});

// PATCH /api/admin/listings/:listingId/availability  (APPROVED listings only)
const listingAvailabilitySchema = z.object({
  isAvailable: z.boolean({ error: "isAvailable must be true or false" }),
  expectedUpdatedAt: expectedUpdatedAtSchema,
});

// ---- Users, providers, bookings, categories ----

const ROLES = ["CUSTOMER", "PROVIDER", "ADMIN"];
const BOOKING_STATUSES = ["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"];

// GET /api/admin/users?q=&role=&status=&page=&limit=
const ACCOUNT_STATUSES = ["ACTIVE", "BLOCKED"];
const adminUsersQuerySchema = z.object({
  q: searchSchema(),
  role: z.enum(ROLES, { error: `Role must be one of: ${ROLES.join(", ")}` }).optional(),
  status: z.enum(ACCOUNT_STATUSES, { error: `Status must be one of: ${ACCOUNT_STATUSES.join(", ")}` }).optional(),
  page: pageSchema,
  limit: limitSchema,
});
const adminUserParamsSchema = z.object({ userId: idSchema("user id") });

// GET /api/admin/providers?q=&page=&limit=
const adminProvidersQuerySchema = z.object({ q: searchSchema(), page: pageSchema, limit: limitSchema });
const adminProviderParamsSchema = z.object({ providerId: idSchema("provider id") });

// GET /api/admin/bookings?status=&q=&page=&limit=  (read-only)
const adminBookingsQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES, { error: `Status must be one of: ${BOOKING_STATUSES.join(", ")}` }).optional(),
  q: searchSchema(),
  page: pageSchema,
  limit: limitSchema,
});
const adminBookingParamsSchema = z.object({ bookingId: idSchema("booking id") });

const adminCategoryParamsSchema = z.object({ categoryId: idSchema("category id") });
// PATCH /api/admin/categories/:categoryId  { isActive }
const categoryActiveSchema = z.object({
  isActive: z.boolean({ error: "isActive must be true or false" }),
});

// ---- Account management (Phase P6) ----

const ACCOUNT_REASON_MIN = 5;
const ACCOUNT_REASON_MAX = 500;
// Why the admin did it; stored in the audit log (and shown to admins only)
const accountReasonSchema = z
  .string({ error: "A reason is required" })
  .trim()
  .min(ACCOUNT_REASON_MIN, `The reason must be at least ${ACCOUNT_REASON_MIN} characters`)
  .max(ACCOUNT_REASON_MAX, `The reason must be at most ${ACCOUNT_REASON_MAX} characters`);

// POST /api/admin/users/:userId/block | unblock
const accountActionSchema = z.object({ reason: accountReasonSchema });

// POST /api/admin/users/:userId/role  (ADMIN is not accepted: nobody is promoted to admin here)
const MANAGEABLE_ROLES = ["CUSTOMER", "PROVIDER"];
const changeRoleSchema = z.object({
  role: z.enum(MANAGEABLE_ROLES, { error: `Role must be one of: ${MANAGEABLE_ROLES.join(", ")}` }),
  reason: accountReasonSchema,
  businessName: businessNameSchema.optional(),
});

// GET /api/admin/audit-logs?targetUserId=&action=&page=&limit=
const AUDIT_ACTIONS = [
  "USER_BLOCKED",
  "USER_UNBLOCKED",
  "USER_ROLE_CHANGED",
  "BUSINESS_CREATED",
  "BUSINESS_UPDATED",
  "BUSINESS_CONSENT_RECORDED",
  "BUSINESS_TRANSFERRED",
];
const auditLogsQuerySchema = z.object({
  targetUserId: idSchema("user id").optional(),
  action: z.enum(AUDIT_ACTIONS, { error: `Action must be one of: ${AUDIT_ACTIONS.join(", ")}` }).optional(),
  page: pageSchema,
  limit: limitSchema,
});

module.exports = {
  ACCOUNT_REASON_MIN,
  ACCOUNT_REASON_MAX,
  accountActionSchema,
  changeRoleSchema,
  auditLogsQuerySchema,
  REJECTION_REASON_MIN,
  REJECTION_REASON_MAX,
  adminListingParamsSchema,
  adminListingsQuerySchema,
  approveListingSchema,
  rejectListingSchema,
  listingAvailabilitySchema,
  adminUsersQuerySchema,
  adminUserParamsSchema,
  adminProvidersQuerySchema,
  adminProviderParamsSchema,
  adminBookingsQuerySchema,
  adminBookingParamsSchema,
  adminCategoryParamsSchema,
  categoryActiveSchema,
};
