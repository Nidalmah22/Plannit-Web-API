// validators/provider.validators.js
// Input rules for the provider API (/api/provider/...).
//
// Security notes:
// - Unknown fields are stripped, so "status", "providerProfileId", "userId", "id" or
//   "createdAt" sent by a client are ignored: status only changes through the
//   submit endpoint (provider) or the admin review (later phase), and ownership always
//   comes from the authenticated session.
// - Cross-field rules that depend on the stored listing (priceMin <= priceMax after a
//   partial update) are checked again in services/provider.service.js.

const { z } = require("zod");
const { moneySchema, currencySchema, idSchema } = require("./budget.validators");
const { optionalEmailSchema, optionalPhoneSchema } = require("./guests.validators");
const { PRICING_TYPES, isGoogleMapsUrl, normalizeWhatsapp } = require("../services/listingRules");

// Must match enum ListingStatus in prisma/schema.prisma
const LISTING_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED"];

const LIMITS = Object.freeze({
  BUSINESS_NAME_MIN: 2,
  BUSINESS_NAME_MAX: 120,
  PROFILE_DESCRIPTION_MAX: 2000,
  CITY_MIN: 2,
  CITY_MAX: 80,
  ADDRESS_MAX: 200,
  TITLE_MIN: 2,
  TITLE_MAX: 120,
  DESCRIPTION_MAX: 2000,
  AREA_MIN: 2,
  AREA_MAX: 120,
  LOCATION_MAX: 160,
  LANDMARK_MAX: 160,
  MAP_URL_MAX: 1000,
  CAPACITY_MIN: 1,
  CAPACITY_MAX: 100000,
  IMAGES_MAX: 10,
  IMAGE_URL_MAX: 1000,
});

// ---- Shared field helpers ----

// Required trimmed text with length limits
const requiredText = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min > 1 ? `${label} must be at least ${min} characters` : `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

// Optional trimmed text; empty text becomes null (clears the value)
const optionalText = (label, max) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => (value === "" ? null : value));

// Optional money amount (> 0, max 2 decimals); null clears it
const optionalMoney = (label) => moneySchema({ label, allowZero: false }).nullable();

const capacitySchema = z
  .number({ error: "Capacity must be a whole number" })
  .int("Capacity must be a whole number")
  .min(LIMITS.CAPACITY_MIN, `Capacity must be at least ${LIMITS.CAPACITY_MIN}`)
  .max(LIMITS.CAPACITY_MAX, `Capacity must be at most ${LIMITS.CAPACITY_MAX}`);

// Image URL: absolute https URL with a host and no embedded credentials.
// (No file uploads yet: providers paste links to images hosted elsewhere.)
const imageUrlSchema = z
  .string({ error: "Image URL must be text" })
  .trim()
  .min(1, "Image URL is required")
  .max(LIMITS.IMAGE_URL_MAX, `Image URL must be at most ${LIMITS.IMAGE_URL_MAX} characters`)
  .refine(
    (value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
      } catch {
        return false;
      }
    },
    { message: "Image URL must be a valid https:// link" }
  );

const imagesSchema = z
  .array(imageUrlSchema, { error: "Images must be a list of URLs" })
  .max(LIMITS.IMAGES_MAX, `At most ${LIMITS.IMAGES_MAX} images are allowed`)
  .refine((urls) => new Set(urls).size === urls.length, { message: "Image URLs must be unique" });

// ---- Provider profile ----

// PATCH /api/provider/profile (any subset, at least one field)
const updateProviderProfileSchema = z
  .object({
    businessName: requiredText("Business name", LIMITS.BUSINESS_NAME_MIN, LIMITS.BUSINESS_NAME_MAX).optional(),
    description: optionalText("Description", LIMITS.PROFILE_DESCRIPTION_MAX).nullable().optional(),
    phone: optionalPhoneSchema.nullable().optional(),
    city: optionalText("City", LIMITS.CITY_MAX).nullable().optional(),
    address: optionalText("Address", LIMITS.ADDRESS_MAX).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

// ---- Listings ----

const listingParamsSchema = z.object({
  listingId: idSchema("listing id"),
});

const listListingsQuerySchema = z.object({
  status: z
    .enum(LISTING_STATUSES, { error: `Status must be one of: ${LISTING_STATUSES.join(", ")}` })
    .optional(),
});

// Optional text with a minimum length when present; empty text becomes null
const optionalTextMin = (label, min, max) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .refine((value) => value === "" || value.length >= min, {
      message: `${label} must be at least ${min} characters`,
    })
    .transform((value) => (value === "" ? null : value));

const mapUrlSchema = z
  .string({ error: "Map link must be text" })
  .trim()
  .max(LIMITS.MAP_URL_MAX, `Map link must be at most ${LIMITS.MAP_URL_MAX} characters`)
  .refine((value) => value === "" || isGoogleMapsUrl(value), {
    message: "Map link must be a valid https:// Google Maps link",
  })
  .transform((value) => (value === "" ? null : value));

// Coordinates: decimal degrees, stored with 6 decimals (about 10 cm)
const coordinateSchema = (label, limit) =>
  z
    .number({ error: `${label} must be a number` })
    .finite(`${label} must be a number`)
    .min(-limit, `${label} must be between -${limit} and ${limit}`)
    .max(limit, `${label} must be between -${limit} and ${limit}`)
    .transform((value) => Math.round(value * 1e6) / 1e6);

const whatsappSchema = z
  .string({ error: "WhatsApp number must be text" })
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const normalized = normalizeWhatsapp(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "WhatsApp number must be in international format, e.g. +962 79 123 4567",
      });
      return z.NEVER;
    }
    return normalized;
  });

const pricingTypeSchema = z.enum(PRICING_TYPES, {
  error: `Pricing type must be one of: ${PRICING_TYPES.join(", ")}`,
});

// Fields a provider may set. status / providerProfileId are deliberately absent.
// Drafts may leave most fields empty, but every value that IS sent must be valid;
// completeness is enforced when the listing goes to review (services/listingRules.js).
const listingFields = {
  categoryId: idSchema("category id"),
  titleEn: optionalTextMin("English title", LIMITS.TITLE_MIN, LIMITS.TITLE_MAX).nullable(),
  titleAr: optionalTextMin("Arabic title", LIMITS.TITLE_MIN, LIMITS.TITLE_MAX).nullable(),
  descriptionEn: optionalText("English description", LIMITS.DESCRIPTION_MAX).nullable(),
  descriptionAr: optionalText("Arabic description", LIMITS.DESCRIPTION_MAX).nullable(),
  // Location
  city: optionalTextMin("City", LIMITS.CITY_MIN, LIMITS.CITY_MAX).nullable(),
  area: optionalTextMin("Area", LIMITS.AREA_MIN, LIMITS.AREA_MAX).nullable(),
  locationEn: optionalText("English street address", LIMITS.LOCATION_MAX).nullable(),
  locationAr: optionalText("Arabic street address", LIMITS.LOCATION_MAX).nullable(),
  landmark: optionalText("Landmark", LIMITS.LANDMARK_MAX).nullable(),
  mapUrl: mapUrlSchema.nullable(),
  latitude: coordinateSchema("Latitude", 90).nullable(),
  longitude: coordinateSchema("Longitude", 180).nullable(),
  // Pricing
  pricingType: pricingTypeSchema.nullable(),
  priceAmount: optionalMoney("Price"),
  priceMin: optionalMoney("Minimum price"),
  priceMax: optionalMoney("Maximum price"),
  currency: currencySchema,
  capacity: capacitySchema.nullable(),
  // Contact
  contactPhone: optionalPhoneSchema.nullable(),
  whatsappPhone: whatsappSchema.nullable(),
  contactEmail: optionalEmailSchema.nullable(),
  isAvailable: z.boolean({ error: "Availability must be true or false" }),
  images: imagesSchema,
};

// Cross-field rules on the fields present in the request
// (the service repeats them against the stored values on partial updates)
function checkCrossFields(data, ctx) {
  if (data.priceMin != null && data.priceMax != null && Number(data.priceMin) > Number(data.priceMax)) {
    ctx.addIssue({
      code: "custom",
      path: ["priceMin"],
      message: "Minimum price must not be greater than the maximum price",
    });
  }
  // Coordinates travel together: both set, both cleared (null), or both left out
  const sentLat = data.latitude !== undefined;
  const sentLng = data.longitude !== undefined;
  if (sentLat !== sentLng || (sentLat && (data.latitude === null) !== (data.longitude === null))) {
    ctx.addIssue({
      code: "custom",
      path: [data.latitude == null ? "latitude" : "longitude"],
      message: "Provide both latitude and longitude, or neither",
    });
  }
}

// POST /api/provider/listings (saved as DRAFT)
// Required: categoryId and a name in at least one language. Everything else may be
// completed later, but the listing cannot be submitted for review until it is complete.
const createListingSchema = z
  .object(
    Object.fromEntries(
      Object.entries(listingFields).map(([key, schema]) => [key, key === "categoryId" ? schema : schema.optional()])
    )
  )
  .superRefine((data, ctx) => {
    if (!data.titleEn && !data.titleAr) {
      ctx.addIssue({ code: "custom", path: ["titleEn"], message: "Enter the service name in English or Arabic" });
    }
    checkCrossFields(data, ctx);
  });

// PATCH /api/provider/listings/:listingId (any subset, at least one field).
// "images", when sent, is the complete new image list; images whose URL stays in the
// list keep their stored records (send [] to remove all images).
const updateListingSchema = z
  .object(Object.fromEntries(Object.entries(listingFields).map(([key, schema]) => [key, schema.optional()])))
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  })
  .superRefine(checkCrossFields);

// ---- Public marketplace (GET /api/listings) ----

const optionalQueryText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => (value === "" ? undefined : value))
    .optional();

const optionalQueryMoney = (label) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : value))
    .pipe(moneySchema({ label, allowZero: true }).optional())
    .optional();

const publicListingsQuerySchema = z
  .object({
    categoryId: idSchema("category id").optional(),
    category: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{1,60}$/, "category must be a category slug")
      .optional(),
    city: optionalQueryText("city", LIMITS.CITY_MAX),
    area: optionalQueryText("area", LIMITS.AREA_MAX),
    minPrice: optionalQueryMoney("minPrice"),
    maxPrice: optionalQueryMoney("maxPrice"),
    minCapacity: z.coerce
      .number()
      .int("minCapacity must be a whole number")
      .min(1, "minCapacity must be at least 1")
      .max(LIMITS.CAPACITY_MAX, `minCapacity must be at most ${LIMITS.CAPACITY_MAX}`)
      .optional(),
    page: z.coerce.number().int("page must be a whole number").min(1, "page must be at least 1").default(1),
    limit: z.coerce
      .number()
      .int("limit must be a whole number")
      .min(1, "limit must be at least 1")
      .max(50, "limit must be at most 50")
      .default(20),
  })
  .superRefine((data, ctx) => {
    if (data.minPrice != null && data.maxPrice != null && Number(data.minPrice) > Number(data.maxPrice)) {
      ctx.addIssue({ code: "custom", path: ["minPrice"], message: "minPrice must not be greater than maxPrice" });
    }
  });

module.exports = {
  // Shared with the admin business validators (validators/adminBusinesses.validators.js)
  listingFields,
  checkCrossFields,
  optionalText,
  requiredText,
  publicListingsQuerySchema,
  LISTING_STATUSES,
  PRICING_TYPES,
  LIMITS,
  updateProviderProfileSchema,
  listingParamsSchema,
  listListingsQuerySchema,
  createListingSchema,
  updateListingSchema,
};
