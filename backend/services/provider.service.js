// services/provider.service.js
// Business logic for provider accounts: business profile and own marketplace listings.
//
// Security model:
// - The provider profile is always derived from the authenticated user (req.user.id),
//   never from an id sent by the client.
// - Every listing query is limited to that profile, so another provider's listing behaves
//   exactly like a missing one (404).
// - Providers can never set a listing's status directly:
//     create            -> DRAFT
//     submit            -> DRAFT/REJECTED becomes PENDING (admin review happens later)
//     edit an APPROVED  -> back to PENDING (content changes must be reviewed again)
//   Only an admin (later phase) can make a listing APPROVED or REJECTED.
// - Drafts may be incomplete, but a listing can only be PENDING or APPROVED when every
//   mandatory field is filled in (services/listingRules.js: findMissingForReview).

const { Prisma } = require("@prisma/client");
const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { toDecimal, toMoneyString } = require("./budget.service");
const { categorySelect, ensureActiveCategory, formatCategory } = require("./marketplace.service");
const { findMissingForReview } = require("./listingRules");

// Abuse guard: a single provider cannot create an unlimited number of listings
const MAX_LISTINGS_PER_PROVIDER = 100;

const profileSelect = {
  id: true,
  businessName: true,
  description: true,
  phone: true,
  city: true,
  address: true,
  createdAt: true,
  updatedAt: true,
};

const listingSelect = {
  id: true,
  status: true,
  isAvailable: true,
  // Admin review outcome (the reviewer's identity is not exposed to providers)
  rejectionReason: true,
  reviewedAt: true,
  titleEn: true,
  titleAr: true,
  descriptionEn: true,
  descriptionAr: true,
  city: true,
  area: true,
  locationEn: true,
  locationAr: true,
  landmark: true,
  mapUrl: true,
  latitude: true,
  longitude: true,
  pricingType: true,
  priceAmount: true,
  priceMin: true,
  priceMax: true,
  currency: true,
  capacity: true,
  contactPhone: true,
  whatsappPhone: true,
  contactEmail: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { ...categorySelect, isActive: true } },
  images: {
    orderBy: { sortOrder: "asc" },
    select: { id: true, url: true, sortOrder: true },
  },
};

// Listing fields whose change counts as a "content" change (needs review again).
// isAvailable is intentionally excluded: pausing/resuming a listing needs no review.
const CONTENT_FIELDS = [
  "categoryId",
  "titleEn",
  "titleAr",
  "descriptionEn",
  "descriptionAr",
  "city",
  "area",
  "locationEn",
  "locationAr",
  "landmark",
  "mapUrl",
  "latitude",
  "longitude",
  "pricingType",
  "priceAmount",
  "priceMin",
  "priceMax",
  "currency",
  "capacity",
  "contactPhone",
  "whatsappPhone",
  "contactEmail",
  "images",
];

const MONEY_FIELDS = ["priceAmount", "priceMin", "priceMax"];
const COORDINATE_FIELDS = ["latitude", "longitude"];

const moneyOrNull = (value) => (value == null ? null : toMoneyString(toDecimal(value)));
const numberOrNull = (value) => (value == null ? null : Number(value));

/**
 * API shape of a listing: money as "1500.00" strings, coordinates as numbers, the
 * category's requirements, and which mandatory fields are still missing for review.
 */
function formatListing(listing) {
  const missing = findMissingForReview(listing).map((issue) => issue.field);
  return {
    ...listing,
    latitude: numberOrNull(listing.latitude),
    longitude: numberOrNull(listing.longitude),
    priceAmount: moneyOrNull(listing.priceAmount),
    priceMin: moneyOrNull(listing.priceMin),
    priceMax: moneyOrNull(listing.priceMax),
    category: listing.category ? formatCategory(listing.category) : null,
    completeness: { readyForReview: missing.length === 0, missing },
  };
}

/**
 * The provider's own view of a listing: the admin's rejection reason is shown only while
 * the listing is REJECTED (after a resubmission it is kept for the admin's history, not
 * shown to the provider). Who reviewed the listing is never part of this view.
 */
function formatOwnListing(listing) {
  const formatted = formatListing(listing);
  return { ...formatted, rejectionReason: formatted.status === "REJECTED" ? formatted.rejectionReason : null };
}

// 400 with one detail per missing field
function incompleteError(missing) {
  return ApiError.validation(
    missing,
    "Complete all required fields before submitting this listing for review"
  );
}

const notFound = () => ApiError.notFound("Listing not found");

// ---------------------------------------------------------------------------
// Provider profile
// ---------------------------------------------------------------------------

/**
 * Returns the provider profile of this user, creating it on first use.
 * Callers must already have checked that the user's role is PROVIDER (requireRole).
 * Existing providers were backfilled by a migration; this covers any later case
 * (e.g. a user whose role becomes PROVIDER afterwards).
 */
async function getOrCreateProfile(userId) {
  const existing = await prisma.providerProfile.findUnique({
    where: { userId },
    select: profileSelect,
  });
  if (existing) return existing;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, role: true },
  });
  if (!user) throw ApiError.unauthorized("Account no longer exists");
  // Defence in depth: never create a profile for a non-provider
  if (user.role !== "PROVIDER") {
    throw ApiError.forbidden("Only provider accounts have a business profile");
  }

  try {
    return await prisma.providerProfile.create({
      data: { userId, businessName: user.name },
      select: profileSelect,
    });
  } catch (err) {
    // Two first requests at the same time: the unique userId rejects the second one
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return prisma.providerProfile.findUnique({ where: { userId }, select: profileSelect });
    }
    throw err;
  }
}

async function updateProfile(profileId, data) {
  return prisma.providerProfile.update({
    where: { id: profileId },
    data,
    select: profileSelect,
  });
}

// ---------------------------------------------------------------------------
// Listings (always scoped to the provider's own profile)
// ---------------------------------------------------------------------------

async function findOwnListing(profileId, listingId, db = prisma) {
  const listing = await db.listing.findFirst({
    where: { id: listingId, providerProfileId: profileId },
    select: listingSelect,
  });
  if (!listing) throw notFound();
  return listing;
}

/** GET /api/provider/listings[?status=]: own listings + a count per status */
async function listListings(profileId, { status } = {}) {
  const [listings, grouped] = await Promise.all([
    prisma.listing.findMany({
      where: { providerProfileId: profileId, ...(status ? { status } : {}) },
      orderBy: { updatedAt: "desc" },
      select: listingSelect,
    }),
    prisma.listing.groupBy({
      by: ["status"],
      where: { providerProfileId: profileId },
      _count: { _all: true },
    }),
  ]);

  const summary = { total: 0, DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of grouped) {
    summary[row.status] = row._count._all;
    summary.total += row._count._all;
  }

  return { listings: listings.map(formatOwnListing), summary };
}

async function getListing(profileId, listingId) {
  return formatOwnListing(await findOwnListing(profileId, listingId));
}

const imageRows = (urls) => urls.map((url, index) => ({ url, sortOrder: index }));

/** POST /api/provider/listings: always created as DRAFT */
async function createListing(profileId, data) {
  const { images = [], ...fields } = data;

  const count = await prisma.listing.count({ where: { providerProfileId: profileId } });
  if (count >= MAX_LISTINGS_PER_PROVIDER) {
    throw ApiError.conflict(`A provider can have at most ${MAX_LISTINGS_PER_PROVIDER} listings`);
  }

  await ensureActiveCategory(fields.categoryId);

  const listing = await prisma.listing.create({
    data: {
      ...fields,
      // Never taken from the client
      status: "DRAFT",
      providerProfileId: profileId,
      images: { create: imageRows(images) },
    },
    select: listingSelect,
  });
  return formatOwnListing(listing);
}

// Compares a patch value with the stored value (money as decimals, images as URL lists)
function isSameValue(field, stored, incoming) {
  if (field === "images") {
    const storedUrls = stored.images.map((image) => image.url);
    return storedUrls.length === incoming.length && storedUrls.every((url, i) => url === incoming[i]);
  }
  if (field === "categoryId") return stored.category.id === incoming;
  if (COORDINATE_FIELDS.includes(field)) {
    const current = stored[field];
    if (current == null || incoming == null) return current == null && incoming == null;
    return Number(current) === Number(incoming);
  }
  if (MONEY_FIELDS.includes(field)) {
    const current = stored[field];
    if (current == null || incoming == null) return current == null && incoming == null;
    return toDecimal(current).equals(toDecimal(incoming));
  }
  return (stored[field] ?? null) === (incoming ?? null);
}

/**
 * Replaces a listing's image list with `urls` while keeping the stored record of every
 * image whose URL is still in the list (only its order may change). Removed URLs are
 * deleted, new URLs are created.
 */
async function syncImages(tx, listingId, storedImages, urls) {
  const storedByUrl = new Map(storedImages.map((image) => [image.url, image]));
  const keep = new Set(urls);

  const removedIds = storedImages.filter((image) => !keep.has(image.url)).map((image) => image.id);
  if (removedIds.length > 0) {
    await tx.listingImage.deleteMany({ where: { listingId, id: { in: removedIds } } });
  }

  const created = [];
  for (const [index, url] of urls.entries()) {
    const stored = storedByUrl.get(url);
    if (!stored) created.push({ listingId, url, sortOrder: index });
    else if (stored.sortOrder !== index) {
      await tx.listingImage.update({ where: { id: stored.id }, data: { sortOrder: index } });
    }
  }
  if (created.length > 0) await tx.listingImage.createMany({ data: created });
}

/**
 * PATCH /api/provider/listings/:listingId
 * - Only the provider's own listing (404 otherwise).
 * - priceMin <= priceMax is checked on the final values (stored + patch).
 * - "images" is the complete new list; unchanged images keep their records.
 * - A content change to an APPROVED listing sends it back to PENDING review.
 * - A PENDING / APPROVED listing must stay complete: an edit that removes a mandatory
 *   field is rejected (nothing is saved). Drafts and rejected listings may be incomplete.
 */
async function updateListing(profileId, listingId, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await findOwnListing(profileId, listingId, tx);

    const changed = Object.keys(data).filter((field) => !isSameValue(field, existing, data[field]));
    const contentChanged = changed.some((field) => CONTENT_FIELDS.includes(field));

    if ("categoryId" in data && changed.includes("categoryId")) {
      await ensureActiveCategory(data.categoryId, tx);
    }

    const finalValue = (field) => (field in data ? data[field] : existing[field]);

    if (!finalValue("titleEn") && !finalValue("titleAr")) {
      throw ApiError.validation(
        [{ location: "body", field: "titleEn", message: "Enter the service name in English or Arabic" }],
        "Enter the service name in English or Arabic"
      );
    }

    const finalMin = finalValue("priceMin");
    const finalMax = finalValue("priceMax");
    if (finalMin != null && finalMax != null && toDecimal(finalMin).greaterThan(toDecimal(finalMax))) {
      throw ApiError.validation(
        [{ location: "body", field: "priceMin", message: "Minimum price must not be greater than the maximum price" }],
        "Minimum price must not be greater than the maximum price"
      );
    }

    const { images, ...fields } = data;
    const updateData = { ...fields };
    if (contentChanged && existing.status === "APPROVED") {
      updateData.status = "PENDING";
    }

    if (images !== undefined && changed.includes("images")) {
      await syncImages(tx, listingId, existing.images, images);
    }

    const listing = await tx.listing.update({
      where: { id: listingId },
      data: updateData,
      select: listingSelect,
    });

    // Listings in (or going back to) review must remain complete
    if (contentChanged && (listing.status === "PENDING" || listing.status === "APPROVED")) {
      const missing = findMissingForReview(listing);
      if (missing.length > 0) {
        throw ApiError.validation(
          missing,
          "A listing in review must stay complete. Fill in the required fields or remove the change."
        );
      }
    }

    return formatOwnListing(listing);
  });
}

/** DELETE /api/provider/listings/:listingId (images are removed by cascade) */
async function deleteListing(profileId, listingId) {
  const { count } = await prisma.listing.deleteMany({
    where: { id: listingId, providerProfileId: profileId },
  });
  if (count === 0) throw notFound();
}

/**
 * POST /api/provider/listings/:listingId/submit
 * DRAFT or REJECTED -> PENDING, only when every mandatory field is filled in.
 * The status change is a single conditional statement that also requires the listing to
 * be unchanged since the completeness check, so a concurrent edit or a second submit
 * cannot slip an incomplete listing into review.
 */
async function submitListing(profileId, listingId) {
  const listing = await findOwnListing(profileId, listingId); // 404 if missing / not yours

  if (listing.status !== "DRAFT" && listing.status !== "REJECTED") {
    throw ApiError.conflict(
      listing.status === "PENDING"
        ? "This listing is already waiting for review"
        : "Only draft or rejected listings can be submitted for review",
      { status: listing.status }
    );
  }

  const missing = findMissingForReview(listing);
  if (missing.length > 0) throw incompleteError(missing);

  const { count } = await prisma.listing.updateMany({
    where: {
      id: listingId,
      providerProfileId: profileId,
      status: listing.status,
      updatedAt: listing.updatedAt,
    },
    data: { status: "PENDING" },
  });

  if (count === 0) {
    throw ApiError.conflict("This listing was changed at the same time. Please try again.", {
      status: (await findOwnListing(profileId, listingId)).status,
    });
  }

  return getListing(profileId, listingId);
}

module.exports = {
  MAX_LISTINGS_PER_PROVIDER,
  // Shared with the admin-managed business edits (services/adminBusinesses.service.js)
  CONTENT_FIELDS,
  isSameValue,
  listingSelect,
  formatListing,
  getOrCreateProfile,
  updateProfile,
  listListings,
  getListing,
  createListing,
  updateListing,
  deleteListing,
  submitListing,
};
