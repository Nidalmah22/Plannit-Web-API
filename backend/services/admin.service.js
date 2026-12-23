// services/admin.service.js
// Admin review of marketplace listings. Only reachable through routes guarded by
// requireAuth + requireRole("ADMIN") (routes/admin.routes.js).
//
// Review rules:
// - Only a PENDING listing can be approved or rejected (409 otherwise).
// - Approving requires the listing to be complete (same rule as submitting).
// - Rejecting requires a reason, which is stored and shown to the provider.
// - Stale review protection: every decision carries the listing version the admin was
//   looking at (its updatedAt). If the listing changed after the admin opened it (e.g. the
//   provider edited it), the decision is refused with 409 { stale: true } and nothing changes.
// - Each decision is a single conditional update on (id, PENDING, that version), so two
//   admins (or an admin and a provider editing the listing) can never both "win".
// - The admin API never changes listing content or ownership.
// - Phase P5: admins can also browse every listing (search / filters) and pause or resume an
//   APPROVED listing (the same availability switch the provider uses; no review needed).
//   That change carries the reviewed version too, so it never overwrites an unseen edit.
// - Listings of ADMIN-MANAGED businesses (no provider account, listed with the owner's
//   permission) are reviewed against the directory standard instead, and can only be
//   approved once the owner's consent is recorded and every review flag is resolved
//   (listingRules.findMissingForManaged). Owner listings keep the full rule.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { findMissingForManaged, findMissingForReview } = require("./listingRules");
const { listingSelect, formatListing } = require("./provider.service");

const reviewSelect = {
  ...listingSelect,
  websiteUrl: true,
  providerProfile: {
    select: {
      id: true,
      businessName: true,
      managementType: true,
      consentRecordedAt: true,
      adminFlags: true,
      user: { select: { name: true } },
    },
  },
  reviewedBy: { select: { id: true, name: true } },
};

const isManaged = (listing) => listing.providerProfile?.managementType === "ADMIN_MANAGED";

// What still blocks approval: the directory standard for admin-managed businesses,
// the full review rule for everyone else
function missingForApproval(listing) {
  return isManaged(listing) ? findMissingForManaged(listing, listing.providerProfile) : findMissingForReview(listing);
}

function formatForReview(listing) {
  const { providerProfile, reviewedBy, ...rest } = listing;
  const formatted = formatListing(rest);
  const managed = providerProfile.managementType === "ADMIN_MANAGED";
  if (managed) {
    const missing = missingForApproval(listing).map((issue) => issue.field);
    formatted.completeness = { readyForReview: missing.length === 0, missing };
  }
  return {
    ...formatted,
    provider: {
      profileId: providerProfile.id,
      businessName: providerProfile.businessName,
      accountName: providerProfile.user?.name || null,
      managementType: providerProfile.managementType,
    },
    reviewedBy: reviewedBy || null,
  };
}

const notFound = () => ApiError.notFound("Listing not found");

// Search / filter conditions shared by the list and its per-status counts
function listingFilters({ q, categoryId, city, providerId }) {
  const and = [];
  if (q) {
    and.push({
      OR: [
        { titleEn: { contains: q, mode: "insensitive" } },
        { titleAr: { contains: q, mode: "insensitive" } },
        { providerProfile: { businessName: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  if (categoryId) and.push({ categoryId });
  if (city) and.push({ city: { equals: city, mode: "insensitive" } });
  if (providerId) and.push({ providerProfileId: providerId });
  return and.length ? { AND: and } : {};
}

/**
 * GET /api/admin/listings: review queue (oldest first), PENDING unless another status is asked.
 * status "ALL" lists every status, most recently updated first. Counts follow the filters.
 */
async function listListings({ status, page, limit, ...filters }) {
  const base = listingFilters(filters);
  const where = status === "ALL" ? base : { ...base, status };
  const [total, listings, grouped] = await Promise.all([
    prisma.listing.count({ where }),
    prisma.listing.findMany({
      where,
      // Review tabs: waiting longest first. All: latest activity first.
      orderBy: status === "ALL" ? [{ updatedAt: "desc" }, { id: "asc" }] : [{ updatedAt: "asc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: reviewSelect,
    }),
    prisma.listing.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
  ]);

  const counts = { DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of grouped) counts[row.status] = row._count._all;
  counts.ALL = counts.DRAFT + counts.PENDING + counts.APPROVED + counts.REJECTED;

  return {
    listings: listings.map(formatForReview),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts },
  };
}

async function getListing(listingId, db = prisma) {
  const listing = await db.listing.findUnique({ where: { id: listingId }, select: reviewSelect });
  if (!listing) throw notFound();
  return listing;
}

const sameInstant = (a, b) => new Date(a).getTime() === new Date(b).getTime();

// Shared steps of approve / reject. expectedUpdatedAt: the version the admin reviewed.
async function decide(adminId, listingId, expectedUpdatedAt, action, data) {
  return prisma.$transaction(async (tx) => {
    const listing = await getListing(listingId, tx);

    if (listing.status !== "PENDING") {
      throw ApiError.conflict(`Only pending listings can be ${action}d (this listing is ${listing.status})`, {
        status: listing.status,
      });
    }

    if (!sameInstant(listing.updatedAt, expectedUpdatedAt)) {
      throw ApiError.conflict(
        "This listing was changed after you opened it. Reload it and review the latest version.",
        { stale: true, currentUpdatedAt: listing.updatedAt.toISOString() }
      );
    }

    if (action === "approve") {
      const missing = missingForApproval(listing);
      if (missing.length > 0) {
        throw ApiError.conflict("This listing is incomplete and cannot be approved; reject it with a reason instead", {
          missing: missing.map((issue) => issue.field),
        });
      }
    }

    const { count } = await tx.listing.updateMany({
      // Atomic: only the version the admin reviewed, and only while still PENDING
      where: { id: listingId, status: "PENDING", updatedAt: expectedUpdatedAt },
      data: { ...data, reviewedAt: new Date(), reviewedById: adminId },
    });
    if (count === 0) {
      throw ApiError.conflict("The listing changed while it was being reviewed. Reload it and try again.", {
        stale: true,
      });
    }

    return formatForReview(await getListing(listingId, tx));
  });
}

/** POST /api/admin/listings/:listingId/approve: PENDING -> APPROVED (clears an old rejection reason) */
function approveListing(adminId, listingId, expectedUpdatedAt) {
  return decide(adminId, listingId, expectedUpdatedAt, "approve", { status: "APPROVED", rejectionReason: null });
}

/** POST /api/admin/listings/:listingId/reject: PENDING -> REJECTED with the reason */
function rejectListing(adminId, listingId, expectedUpdatedAt, reason) {
  return decide(adminId, listingId, expectedUpdatedAt, "reject", { status: "REJECTED", rejectionReason: reason });
}

/**
 * PATCH /api/admin/listings/:listingId/availability: pause or resume an APPROVED listing.
 * Refused (409) for other statuses, or if the listing changed since the admin opened it.
 */
async function setListingAvailability(listingId, isAvailable, expectedUpdatedAt) {
  return prisma.$transaction(async (tx) => {
    const listing = await getListing(listingId, tx);
    if (listing.status !== "APPROVED") {
      throw ApiError.conflict(`Only approved listings can be paused or resumed (this listing is ${listing.status})`, {
        status: listing.status,
      });
    }
    if (!sameInstant(listing.updatedAt, expectedUpdatedAt)) {
      throw ApiError.conflict(
        "This listing was changed after you opened it. Reload it and try again.",
        { stale: true, currentUpdatedAt: listing.updatedAt.toISOString() }
      );
    }
    if (listing.isAvailable === isAvailable) return formatForReview(listing); // already so

    const { count } = await tx.listing.updateMany({
      where: { id: listingId, status: "APPROVED", updatedAt: expectedUpdatedAt },
      data: { isAvailable },
    });
    if (count === 0) {
      throw ApiError.conflict("The listing changed meanwhile. Reload it and try again.", { stale: true });
    }
    return formatForReview(await getListing(listingId, tx));
  });
}

module.exports = {
  reviewSelect,
  formatForReview,
  listListings,
  setListingAvailability,
  getListing: async (listingId) => formatForReview(await getListing(listingId)),
  approveListing,
  rejectListing,
};
