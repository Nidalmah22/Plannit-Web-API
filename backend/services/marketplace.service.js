// services/marketplace.service.js
// Read-side marketplace logic shared by the public API and the provider API:
//   - active categories (the database is the source of truth, not the frontend mock data)
//   - the single rule that decides which listings may ever be shown publicly

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { toDecimal, toMoneyString } = require("./budget.service");
const { getCategoryRequirements } = require("./listingRules");

const categorySelect = {
  id: true,
  slug: true,
  nameEn: true,
  nameAr: true,
  descriptionEn: true,
  descriptionAr: true,
  sortOrder: true,
};

/**
 * THE public visibility rule. Every public marketplace query must use this filter:
 * only APPROVED listings that the provider marked available, in an active category.
 * DRAFT, PENDING and REJECTED listings are never public.
 */
const PUBLIC_LISTING_WHERE = Object.freeze({
  status: "APPROVED",
  isAvailable: true,
  category: { isActive: true },
  providerProfile: {
    OR: [
      // A provider's own listing: the owner must still be an active provider (not suspended,
      // not changed to customer). Their listings are kept and come back if the account is restored.
      { managementType: "OWNER", user: { role: "PROVIDER", isBlocked: false } },
      // A business listed by an admin with the owner's permission (no account behind it).
      // Approval of these listings also requires recorded consent (admin.service.js).
      { managementType: "ADMIN_MANAGED", userId: null },
    ],
  },
});

// Adds the category-specific listing requirements (e.g. { capacity: true } for venues)
function formatCategory(category) {
  return { ...category, requirements: getCategoryRequirements(category.slug) };
}

// GET /api/categories: active categories in display order
async function listActiveCategories() {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    select: categorySelect,
  });
  return { categories: categories.map(formatCategory) };
}

/**
 * Throws a 400 validation error unless the category exists AND is active.
 * Used whenever a provider sets a listing's category.
 */
async function ensureActiveCategory(categoryId, db = prisma) {
  const category = await db.category.findFirst({
    where: { id: categoryId, isActive: true },
    select: { id: true },
  });
  if (!category) {
    throw ApiError.validation(
      [{ location: "body", field: "categoryId", message: "Category does not exist or is not active" }],
      "Category does not exist or is not active"
    );
  }
  return category;
}

// ---------------------------------------------------------------------------
// Public marketplace (read-only). Every query goes through PUBLIC_LISTING_WHERE.
// Only fields meant for customers are selected: the listing's own contact details and
// the provider's business name; never the provider's account, email or profile phone.
// ---------------------------------------------------------------------------

const publicCardSelect = {
  id: true,
  titleEn: true,
  titleAr: true,
  city: true,
  area: true,
  pricingType: true,
  priceAmount: true,
  priceMin: true,
  priceMax: true,
  currency: true,
  capacity: true,
  category: { select: categorySelect },
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
  providerProfile: { select: { businessName: true, managementType: true } },
};

const publicDetailSelect = {
  ...publicCardSelect,
  descriptionEn: true,
  descriptionAr: true,
  locationEn: true,
  locationAr: true,
  landmark: true,
  mapUrl: true,
  latitude: true,
  longitude: true,
  contactPhone: true,
  whatsappPhone: true,
  contactEmail: true,
  websiteUrl: true,
  updatedAt: true,
  images: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, sortOrder: true } },
};

const moneyOrNull = (value) => (value == null ? null : toMoneyString(toDecimal(value)));

function formatPublicListing(listing) {
  const { providerProfile, images, ...rest } = listing;
  const formatted = {
    ...rest,
    priceAmount: moneyOrNull(listing.priceAmount),
    priceMin: moneyOrNull(listing.priceMin),
    priceMax: moneyOrNull(listing.priceMax),
    category: formatCategory(listing.category),
    providerName: providerProfile?.businessName || null,
    // Admin-managed businesses take no PLANNIT bookings: customers contact them directly
    bookable: providerProfile?.managementType === "OWNER",
  };
  if ("latitude" in listing) {
    formatted.latitude = listing.latitude == null ? null : Number(listing.latitude);
    formatted.longitude = listing.longitude == null ? null : Number(listing.longitude);
    formatted.images = images;
  } else {
    formatted.coverImage = images[0]?.url || null;
  }
  return formatted;
}

/**
 * GET /api/listings: public search by category, city, area, price and capacity.
 * Price filters use the main amount (priceAmount); listings priced on request
 * (no amount) are left out when a price filter is set.
 */
async function searchPublicListings({ categoryId, category, city, area, minPrice, maxPrice, minCapacity, page, limit }) {
  const where = { ...PUBLIC_LISTING_WHERE, category: { ...PUBLIC_LISTING_WHERE.category } };
  if (categoryId) where.categoryId = categoryId;
  if (category) where.category.slug = category;
  if (city) where.city = { equals: city, mode: "insensitive" };
  if (area) where.area = { contains: area, mode: "insensitive" };
  if (minPrice != null || maxPrice != null) {
    where.priceAmount = {
      ...(minPrice != null ? { gte: minPrice } : {}),
      ...(maxPrice != null ? { lte: maxPrice } : {}),
    };
  }
  if (minCapacity != null) where.capacity = { gte: minCapacity };

  const [total, listings] = await Promise.all([
    prisma.listing.count({ where }),
    prisma.listing.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: publicCardSelect,
    }),
  ]);

  return {
    listings: listings.map(formatPublicListing),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/** GET /api/listings/:listingId: 404 unless the listing is public */
async function getPublicListing(listingId) {
  const listing = await prisma.listing.findFirst({
    where: { ...PUBLIC_LISTING_WHERE, id: listingId },
    select: publicDetailSelect,
  });
  if (!listing) throw ApiError.notFound("Listing not found");
  return formatPublicListing(listing);
}

module.exports = {
  PUBLIC_LISTING_WHERE,
  categorySelect,
  formatCategory,
  listActiveCategories,
  ensureActiveCategory,
  searchPublicListings,
  getPublicListing,
};
