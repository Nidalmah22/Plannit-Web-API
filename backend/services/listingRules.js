// services/listingRules.js
// Marketplace listing rules shared by the validators and the services (no database access).
//
//   - Category-specific requirements (e.g. venues must state their guest capacity)
//   - The "complete enough for review" rule: drafts may be incomplete, but a listing can
//     only be PENDING / APPROVED when every mandatory field is filled in
//   - Google Maps link and WhatsApp number checks

const PRICING_TYPES = ["FIXED", "STARTING_FROM", "PER_HOUR", "PER_PERSON", "CUSTOM_QUOTE"];

const REVIEW_RULES = Object.freeze({
  TITLE_MIN: 2,
  DESCRIPTION_MIN: 20,
  IMAGES_MIN: 1,
});

// ---------------------------------------------------------------------------
// Category-specific requirements
// ---------------------------------------------------------------------------

// Default requirements of every category. Add a key here (and to the frontend form)
// to introduce a new category-specific field.
const DEFAULT_REQUIREMENTS = Object.freeze({
  capacity: false,
});

// Keyed by Category.slug (seeded in prisma/seed.js)
const CATEGORY_REQUIREMENTS = Object.freeze({
  // Wedding halls and venues: the maximum number of guests is mandatory
  venues: Object.freeze({ capacity: true }),
});

function getCategoryRequirements(slug) {
  return { ...DEFAULT_REQUIREMENTS, ...(CATEGORY_REQUIREMENTS[slug] || {}) };
}

// ---------------------------------------------------------------------------
// Completeness for review
// ---------------------------------------------------------------------------

const filled = (value, min = 1) => typeof value === "string" && value.trim().length >= min;

/**
 * Lists the mandatory fields a listing is missing before it may be reviewed.
 * @param listing  a listing as selected by provider.service (with category { slug, isActive } and images)
 * @returns Array<{ location, field, message, rule }> (empty when complete)
 */
function findMissingForReview(listing) {
  const missing = [];
  const add = (field, message) => missing.push({ location: "body", field, message, rule: "required_for_review" });

  if (!listing.category || listing.category.isActive === false) {
    add("categoryId", "Choose an active category");
  }
  if (!filled(listing.titleEn, REVIEW_RULES.TITLE_MIN)) add("titleEn", "English service name is required");
  if (!filled(listing.titleAr, REVIEW_RULES.TITLE_MIN)) add("titleAr", "Arabic service name is required");
  if (!filled(listing.descriptionEn, REVIEW_RULES.DESCRIPTION_MIN)) {
    add("descriptionEn", `English description is required (at least ${REVIEW_RULES.DESCRIPTION_MIN} characters)`);
  }
  if (!filled(listing.descriptionAr, REVIEW_RULES.DESCRIPTION_MIN)) {
    add("descriptionAr", `Arabic description is required (at least ${REVIEW_RULES.DESCRIPTION_MIN} characters)`);
  }
  if (!filled(listing.city)) add("city", "City / governorate is required");
  if (!filled(listing.area)) add("area", "Area / neighborhood is required");

  if (!listing.pricingType) {
    add("pricingType", "Pricing type is required");
  } else if (listing.pricingType !== "CUSTOM_QUOTE" && listing.priceAmount == null) {
    add("priceAmount", "Price is required for this pricing type");
  }

  const requirements = getCategoryRequirements(listing.category?.slug);
  if (requirements.capacity && listing.capacity == null) {
    add("capacity", "Maximum guest capacity is required for this category");
  }

  if (!listing.contactPhone && !listing.whatsappPhone && !listing.contactEmail) {
    add("contact", "Add at least one contact method (phone, WhatsApp or email)");
  }

  if ((listing.images?.length || 0) < REVIEW_RULES.IMAGES_MIN) {
    add("images", "Add at least one image");
  }

  return missing;
}

// ---------------------------------------------------------------------------
// Directory standard (admin-managed businesses only)
// ---------------------------------------------------------------------------

// Cities admin-managed businesses can currently be listed in (Listing.city values)
const DIRECTORY_CITIES = Object.freeze(["Amman", "Irbid"]);

/**
 * Review rule for listings of ADMIN-MANAGED businesses (listed by an admin with the
 * owner's permission). It requires only what the business actually provided:
 * an active category, a name (English or Arabic), a directory city, a pricing type
 * ("price on request" is enough) and at least one contact method.
 * Descriptions, images, area, address and capacity are optional, so nothing has to be
 * invented. Owner-created listings always use findMissingForReview (unchanged).
 * Consent and open admin flags are profile-level checks (services/adminBusinesses.service.js).
 */
function findMissingForDirectory(listing) {
  const missing = [];
  const add = (field, message) => missing.push({ location: "body", field, message, rule: "required_for_review" });

  if (!listing.category || listing.category.isActive === false) {
    add("categoryId", "Choose an active category");
  }
  if (!filled(listing.titleEn, REVIEW_RULES.TITLE_MIN) && !filled(listing.titleAr, REVIEW_RULES.TITLE_MIN)) {
    add("titleEn", "Enter the business name in English or Arabic");
  }
  if (!DIRECTORY_CITIES.includes(listing.city)) {
    add("city", `City must be one of: ${DIRECTORY_CITIES.join(", ")}`);
  }
  if (!listing.pricingType) {
    add("pricingType", "Pricing type is required");
  } else if (listing.pricingType !== "CUSTOM_QUOTE" && listing.priceAmount == null) {
    add("priceAmount", "Price is required for this pricing type");
  }
  if (!listing.contactPhone && !listing.whatsappPhone && !listing.contactEmail) {
    add("contact", "Add at least one contact method (phone, WhatsApp or email)");
  }
  return missing;
}

/**
 * Everything that stops an admin-managed listing from going to review / being approved:
 * the directory standard, plus the business-level rules (the owner's consent must be
 * recorded, and every admin review flag must be resolved).
 * @param listing  listing with category
 * @param profile  { consentRecordedAt, adminFlags }
 */
function findMissingForManaged(listing, profile) {
  const missing = findMissingForDirectory(listing);
  if (!profile?.consentRecordedAt) {
    missing.push({ location: "body", field: "consent", message: "Record the owner's permission first", rule: "required_for_review" });
  }
  if ((profile?.adminFlags?.length || 0) > 0) {
    missing.push({
      location: "body",
      field: "adminFlags",
      message: "Resolve the open review flags first",
      rule: "required_for_review",
    });
  }
  return missing;
}

// ---------------------------------------------------------------------------
// Google Maps links and WhatsApp numbers
// ---------------------------------------------------------------------------

// google.com, google.jo, google.co.uk, ...
const GOOGLE_HOST_RE = /^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/;
const GOOGLE_MAPS_HOST_RE = /^maps\.google\.[a-z]{2,3}(\.[a-z]{2})?$/;

/**
 * True for https Google Maps links only:
 *   https://www.google.com/maps/..., https://maps.google.com/..., https://maps.app.goo.gl/...,
 *   https://goo.gl/maps/...
 * Credentials and other hosts are rejected.
 */
function isGoogleMapsUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  if (GOOGLE_HOST_RE.test(host)) return url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  if (GOOGLE_MAPS_HOST_RE.test(host)) return true;
  if (host === "maps.app.goo.gl") return url.pathname.length > 1;
  if (host === "goo.gl") return url.pathname.startsWith("/maps/");
  return false;
}

/**
 * WhatsApp number in international format: "+" (or "00") then 8–15 digits;
 * spaces, dashes and parentheses are allowed between digits.
 * Returns the cleaned number ("+962 79 123 4567") or null when invalid.
 */
function normalizeWhatsapp(value) {
  const cleaned = String(value).trim().replace(/\s+/g, " ");
  if (!/^(\+|00)[0-9\-() ]+$/.test(cleaned)) return null;
  const digits = cleaned.replace(/^00/, "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) return null;
  return cleaned.startsWith("00") ? `+${cleaned.slice(2)}` : cleaned;
}

module.exports = {
  PRICING_TYPES,
  REVIEW_RULES,
  CATEGORY_REQUIREMENTS,
  getCategoryRequirements,
  findMissingForReview,
  DIRECTORY_CITIES,
  findMissingForDirectory,
  findMissingForManaged,
  isGoogleMapsUrl,
  normalizeWhatsapp,
};
