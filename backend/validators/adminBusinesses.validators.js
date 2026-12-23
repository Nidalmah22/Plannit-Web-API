// validators/adminBusinesses.validators.js
// Input rules for admin-managed businesses (/api/admin/businesses/...). Unknown fields are
// stripped, so status, managementType, userId, providerProfileId or consent "recorded by"
// sent by a client are ignored: those always come from the server.

const { z } = require("zod");
const { idSchema } = require("./budget.validators");
const { optionalPhoneSchema } = require("./guests.validators");
const { LIMITS, LISTING_STATUSES, checkCrossFields, listingFields, optionalText, requiredText } = require("./provider.validators");
const { DIRECTORY_CITIES } = require("../services/listingRules");

// Review flags an admin can set or resolve (a listing cannot be approved while any remain)
const BUSINESS_FLAGS = ["NO_PHONE", "INVALID_PHONE", "CONFIRM_SERVICE", "CONFIRM_DETAILS"];
const CONSENT_METHODS = ["IN_PERSON", "PHONE", "WRITTEN", "EMAIL"];

const LIMITS_BUSINESS = Object.freeze({
  NOTES_MAX: 4000,
  CONSENT_NOTE_MAX: 500,
  SOURCE_NAME_MAX: 120,
  URL_MAX: 500,
  REASON_MIN: 5,
  REASON_MAX: 500,
});

const pageSchema = z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1);
const limitSchema = z.coerce
  .number()
  .int("limit must be a whole number")
  .min(1, "limit must be at least 1")
  .max(100, "limit must be at most 100")
  .default(20);

const searchSchema = z
  .string({ error: "Search must be text" })
  .trim()
  .max(100, "Search must be at most 100 characters")
  .optional()
  .transform((value) => value || undefined);

// https:// link with a host and no embedded credentials; empty text clears it
const httpsUrlSchema = (label) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(LIMITS_BUSINESS.URL_MAX, `${label} must be at most ${LIMITS_BUSINESS.URL_MAX} characters`)
    .refine(
      (value) => {
        if (value === "") return true;
        try {
          const url = new URL(value);
          return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password && !url.port;
        } catch {
          return false;
        }
      },
      { message: `${label} must be a valid https:// link` }
    )
    .transform((value) => (value === "" ? null : value));

// Same version check as the listing review: the updatedAt the admin was looking at
const expectedUpdatedAtSchema = z
  .string({ error: "expectedUpdatedAt (the version you were looking at) is required" })
  .trim()
  .refine((value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) && !Number.isNaN(Date.parse(value)), {
    message: "expectedUpdatedAt must be an updatedAt timestamp (ISO 8601, UTC)",
  })
  .transform((value) => new Date(value));

// Calendar date YYYY-MM-DD, not in the future
const consentDateSchema = z
  .string({ error: "The consent date is required" })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "The consent date must be YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "The consent date is not a valid date")
  .refine((value) => value <= new Date().toISOString().slice(0, 10), "The consent date cannot be in the future")
  .transform((value) => new Date(`${value}T00:00:00Z`));

const consentSchema = z.object({
  method: z.enum(CONSENT_METHODS, { error: `Consent method must be one of: ${CONSENT_METHODS.join(", ")}` }),
  date: consentDateSchema,
  note: optionalText("Consent note", LIMITS_BUSINESS.CONSENT_NOTE_MAX).nullable().optional(),
});

const flagsSchema = z
  .array(z.enum(BUSINESS_FLAGS, { error: `Flags must be among: ${BUSINESS_FLAGS.join(", ")}` }), {
    error: "Flags must be a list",
  })
  .max(BUSINESS_FLAGS.length)
  .transform((flags) => [...new Set(flags)]);

const directoryCitySchema = z.enum(DIRECTORY_CITIES, { error: `City must be one of: ${DIRECTORY_CITIES.join(", ")}` });

// Business (profile) fields an admin may set
const businessFields = {
  businessName: requiredText("Business name", LIMITS.BUSINESS_NAME_MIN, LIMITS.BUSINESS_NAME_MAX),
  description: optionalText("Description", LIMITS.PROFILE_DESCRIPTION_MAX).nullable(),
  phone: optionalPhoneSchema.nullable(),
  city: directoryCitySchema,
  address: optionalText("Address", LIMITS.ADDRESS_MAX).nullable(),
  sourceName: optionalText("Source", LIMITS_BUSINESS.SOURCE_NAME_MAX).nullable(),
  sourceUrl: httpsUrlSchema("Source link").nullable(),
  adminNotes: optionalText("Internal notes", LIMITS_BUSINESS.NOTES_MAX).nullable(),
  adminFlags: flagsSchema,
};

// Listing fields for admin-managed businesses: the provider listing fields without images
// (third-party images are never copied) and availability (use the pause / resume action),
// plus a public website link.
const { images: _images, isAvailable: _isAvailable, ...sharedListingFields } = listingFields;
const managedListingFields = {
  ...sharedListingFields,
  city: directoryCitySchema,
  websiteUrl: httpsUrlSchema("Website").nullable(),
};

const businessParamsSchema = z.object({ businessId: idSchema("business id") });
const businessListingParamsSchema = z.object({ businessId: idSchema("business id"), listingId: idSchema("listing id") });

// GET /api/admin/businesses?q=&city=&categoryId=&status=&flagged=&page=&limit=
const businessesQuerySchema = z.object({
  q: searchSchema,
  city: directoryCitySchema.optional(),
  categoryId: idSchema("category id").optional(),
  status: z.enum(LISTING_STATUSES, { error: `Status must be one of: ${LISTING_STATUSES.join(", ")}` }).optional(),
  flagged: z.enum(["true", "false"], { error: "flagged must be true or false" }).optional(),
  page: pageSchema,
  limit: limitSchema,
});

// POST /api/admin/businesses: business + its first listing (DRAFT) + the owner's consent
const createBusinessSchema = z
  .object({
    ...Object.fromEntries(
      Object.entries(businessFields).map(([key, schema]) => [key, key === "businessName" || key === "city" ? schema : schema.optional()])
    ),
    consent: consentSchema,
    listing: z
      .object(
        Object.fromEntries(
          Object.entries(managedListingFields).map(([key, schema]) => [
            key,
            key === "categoryId" || key === "city" ? schema : schema.optional(),
          ])
        )
      )
      .superRefine((data, ctx) => {
        if (!data.titleEn && !data.titleAr) {
          ctx.addIssue({ code: "custom", path: ["titleEn"], message: "Enter the business name in English or Arabic" });
        }
        checkCrossFields(data, ctx);
      }),
  });

// PATCH /api/admin/businesses/:businessId (any subset + the version being edited)
const updateBusinessSchema = z
  .object({
    ...Object.fromEntries(Object.entries(businessFields).map(([key, schema]) => [key, schema.optional()])),
    expectedUpdatedAt: expectedUpdatedAtSchema,
  })
  .refine((data) => Object.keys(data).length > 1, { message: "Provide at least one field to update" });

// PATCH /api/admin/businesses/:businessId/listings/:listingId
const updateManagedListingSchema = z
  .object({
    ...Object.fromEntries(Object.entries(managedListingFields).map(([key, schema]) => [key, schema.optional()])),
    expectedUpdatedAt: expectedUpdatedAtSchema,
  })
  .refine((data) => Object.keys(data).length > 1, { message: "Provide at least one field to update" })
  .superRefine(checkCrossFields);

// POST /api/admin/businesses/:businessId/consent
const recordConsentSchema = consentSchema.extend({ expectedUpdatedAt: expectedUpdatedAtSchema });

// POST /api/admin/businesses/:businessId/listings/:listingId/submit
const submitManagedListingSchema = z.object({ expectedUpdatedAt: expectedUpdatedAtSchema });

// POST /api/admin/businesses/:businessId/transfer
// The real owner registered a provider account themselves; the admin moves the listings to it.
const transferBusinessSchema = z.object({
  providerEmail: z
    .string({ error: "The owner's provider account email is required" })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(254, "Email must be at most 254 characters"),
  reason: z
    .string({ error: "A reason is required" })
    .trim()
    .min(LIMITS_BUSINESS.REASON_MIN, `The reason must be at least ${LIMITS_BUSINESS.REASON_MIN} characters`)
    .max(LIMITS_BUSINESS.REASON_MAX, `The reason must be at most ${LIMITS_BUSINESS.REASON_MAX} characters`),
  expectedUpdatedAt: expectedUpdatedAtSchema,
});

module.exports = {
  BUSINESS_FLAGS,
  CONSENT_METHODS,
  LIMITS_BUSINESS,
  managedListingFields,
  businessParamsSchema,
  businessListingParamsSchema,
  businessesQuerySchema,
  createBusinessSchema,
  updateBusinessSchema,
  updateManagedListingSchema,
  recordConsentSchema,
  submitManagedListingSchema,
  transferBusinessSchema,
};
