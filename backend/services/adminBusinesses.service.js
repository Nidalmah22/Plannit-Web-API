// services/adminBusinesses.service.js
// Admin-managed businesses: businesses listed on PLANNIT by an admin WITH THE OWNER'S
// PERMISSION, before (or without) the owner registering a provider account.
// Only reachable through routes guarded by requireAuth + requireRole("ADMIN").
//
// Rules:
// - An admin-managed business is a ProviderProfile with managementType ADMIN_MANAGED and NO
//   account (userId null; a database CHECK enforces it). Nobody can sign in as it, so no
//   provider route can ever reach it. No User, password or token is ever created here.
// - Its listings follow the normal lifecycle (DRAFT -> PENDING -> APPROVED / REJECTED, pause
//   and resume) and the normal public visibility rule, but are reviewed against the directory
//   standard (listingRules.findMissingForManaged): the owner's consent must be recorded and
//   every review flag resolved before a listing can go to review or be approved. Approval,
//   rejection and pausing use the existing admin listing endpoints (admin.service.js).
// - They take no PLANNIT bookings (booking.service.js refuses with contactDirectly).
// - Transfer: once the real owner has registered a provider account themselves, an admin moves
//   the listings to that account's profile. The business keeps its record (claimedAt) and
//   becomes read-only. Nothing is deleted.
// - Every change locks the business row (FOR UPDATE), carries the version the admin was looking
//   at (expectedUpdatedAt, 409 { stale: true } otherwise) and writes an audit entry in the same
//   transaction.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { ensureActiveCategory } = require("./marketplace.service");
const { findMissingForManaged } = require("./listingRules");
const { CONTENT_FIELDS, MAX_LISTINGS_PER_PROVIDER, isSameValue } = require("./provider.service");
const { reviewSelect, formatForReview } = require("./admin.service");
const { toDecimal } = require("./budget.service");

const MANAGED = "ADMIN_MANAGED";
const LISTING_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED"];

const businessSelect = {
  id: true,
  businessName: true,
  description: true,
  phone: true,
  city: true,
  address: true,
  managementType: true,
  consentMethod: true,
  consentDate: true,
  consentNote: true,
  consentRecordedAt: true,
  consentRecordedByName: true,
  sourceName: true,
  sourceUrl: true,
  importKey: true,
  adminFlags: true,
  adminNotes: true,
  claimedAt: true,
  claimedByName: true,
  claimedIntoProfileId: true,
  createdAt: true,
  updatedAt: true,
};

const listingSummarySelect = {
  id: true,
  titleEn: true,
  titleAr: true,
  status: true,
  isAvailable: true,
  city: true,
  updatedAt: true,
  category: { select: { id: true, slug: true, nameEn: true, nameAr: true, isActive: true } },
};

const auditSelect = {
  id: true,
  action: true,
  reason: true,
  details: true,
  createdAt: true,
  actorName: true,
  targetName: true,
};

const notFound = () => ApiError.notFound("Business not found");
const sameInstant = (a, b) => new Date(a).getTime() === new Date(b).getTime();
const toDateOnly = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

function formatBusiness(business) {
  return {
    ...business,
    consentDate: toDateOnly(business.consentDate),
    isClaimed: Boolean(business.claimedAt),
  };
}

function staleError(current) {
  return ApiError.conflict("This business was changed after you opened it. Reload it and try again.", {
    stale: true,
    currentUpdatedAt: new Date(current).toISOString(),
  });
}

async function loadActor(tx, adminId) {
  const actor = await tx.user.findUnique({ where: { id: adminId }, select: { id: true, name: true, email: true } });
  if (!actor) throw ApiError.unauthorized("Account no longer exists");
  return actor;
}

function writeAudit(tx, actor, action, { business, reason, details, targetUser = null }) {
  return tx.adminAuditLog.create({
    data: {
      action,
      reason,
      details: { providerProfileId: business.id, ...details },
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
      // Business actions have no target account, except a transfer (the owner's account)
      targetUserId: targetUser?.id || null,
      targetName: targetUser?.name || business.businessName,
      targetEmail: targetUser?.email || "",
    },
  });
}

/** Locks an admin-managed business row for the rest of the transaction (404 otherwise) */
async function lockBusiness(tx, businessId) {
  const locked = await tx.$queryRaw`
    SELECT "id" FROM "ProviderProfile"
    WHERE "id" = ${businessId} AND "managementType" = 'ADMIN_MANAGED'
    FOR UPDATE`;
  if (locked.length === 0) throw notFound();
  return tx.providerProfile.findUnique({ where: { id: businessId }, select: businessSelect });
}

function ensureNotClaimed(business) {
  if (business.claimedAt) {
    throw ApiError.conflict("This business was transferred to its owner's account and can no longer be changed here", {
      claimed: true,
    });
  }
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

/** GET /api/admin/businesses?q=&city=&categoryId=&status=&flagged=&page=&limit= (newest first) */
async function listBusinesses({ q, city, categoryId, status, flagged, page, limit }) {
  const and = [{ managementType: MANAGED }];
  if (q) {
    and.push({
      OR: [
        { businessName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { listings: { some: { titleEn: { contains: q, mode: "insensitive" } } } },
        { listings: { some: { titleAr: { contains: q, mode: "insensitive" } } } },
      ],
    });
  }
  if (city) and.push({ city });
  if (categoryId) and.push({ listings: { some: { categoryId } } });
  if (status) and.push({ listings: { some: { status } } });
  if (flagged === "true") and.push({ NOT: { adminFlags: { isEmpty: true } } });
  if (flagged === "false") and.push({ adminFlags: { isEmpty: true } });
  const where = { AND: and };

  const managedListings = { providerProfile: { managementType: MANAGED } };
  const [total, businesses, byStatus, flaggedCount, claimedCount, allCount] = await Promise.all([
    prisma.providerProfile.count({ where }),
    prisma.providerProfile.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        ...businessSelect,
        listings: { orderBy: [{ updatedAt: "desc" }, { id: "asc" }], select: listingSummarySelect },
      },
    }),
    prisma.listing.groupBy({ by: ["status"], where: managedListings, _count: { _all: true } }),
    prisma.providerProfile.count({ where: { managementType: MANAGED, NOT: { adminFlags: { isEmpty: true } } } }),
    prisma.providerProfile.count({ where: { managementType: MANAGED, claimedAt: { not: null } } }),
    prisma.providerProfile.count({ where: { managementType: MANAGED } }),
  ]);

  const counts = { ALL: allCount, flagged: flaggedCount, claimed: claimedCount };
  for (const s of LISTING_STATUSES) counts[s] = 0;
  for (const row of byStatus) counts[row.status] = row._count._all;

  return {
    businesses: businesses.map(formatBusiness),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts },
  };
}

async function readBusiness(businessId, db = prisma) {
  const business = await db.providerProfile.findFirst({
    where: { id: businessId, managementType: MANAGED },
    select: {
      ...businessSelect,
      listings: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: reviewSelect },
    },
  });
  if (!business) throw notFound();
  const auditLog = await db.adminAuditLog.findMany({
    where: { details: { path: ["providerProfileId"], equals: businessId } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 20,
    select: auditSelect,
  });
  const { listings, ...rest } = business;
  return { ...formatBusiness(rest), listings: listings.map(formatForReview), auditLog };
}

/** GET /api/admin/businesses/:businessId */
async function getBusiness(businessId) {
  return readBusiness(businessId);
}

// ---------------------------------------------------------------------------
// Create (API and CSV import)
// ---------------------------------------------------------------------------

/**
 * Creates an admin-managed business and its listing inside the caller's transaction.
 * Shared by POST /api/admin/businesses and scripts/import-managed-businesses.js.
 * - listingStatus "DRAFT" (default) or "PENDING"; PENDING is only allowed when nothing blocks
 *   review (directory standard, consent, no open flags), otherwise a 400 lists what is missing.
 * - Never creates an account; the listing has no images.
 */
async function createManagedBusiness(tx, actor, data, { listingStatus = "DRAFT", importKey = null } = {}) {
  const { consent, listing: listingData, adminFlags = [], ...profileData } = data;
  await ensureActiveCategory(listingData.categoryId, tx);

  const profile = await tx.providerProfile.create({
    data: {
      ...profileData,
      adminFlags,
      managementType: MANAGED,
      importKey,
      consentMethod: consent.method,
      consentDate: consent.date,
      consentNote: consent.note ?? null,
      consentRecordedAt: new Date(),
      consentRecordedById: actor.id,
      consentRecordedByName: actor.name,
    },
    select: businessSelect,
  });

  let listing = await tx.listing.create({
    data: { ...listingData, status: "DRAFT", providerProfileId: profile.id },
    select: reviewSelect,
  });

  if (listingStatus === "PENDING") {
    const missing = findMissingForManaged(listing, listing.providerProfile);
    if (missing.length > 0) {
      throw ApiError.validation(missing, "This listing is not ready for review");
    }
    listing = await tx.listing.update({ where: { id: listing.id }, data: { status: "PENDING" }, select: reviewSelect });
  }

  await writeAudit(tx, actor, "BUSINESS_CREATED", {
    business: profile,
    reason: `Listed with the owner's permission (${consent.method}, ${toDateOnly(consent.date)})`,
    details: {
      listingId: listing.id,
      listingStatus: listing.status,
      consentMethod: consent.method,
      consentDate: toDateOnly(consent.date),
      ...(importKey ? { importKey } : {}),
      ...(adminFlags.length ? { flags: adminFlags } : {}),
    },
  });

  return { profile, listing };
}

/** POST /api/admin/businesses: the business and its first listing (DRAFT) */
async function createBusiness(adminId, data) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const { profile } = await createManagedBusiness(tx, actor, data);
    return readBusiness(profile.id, tx);
  });
}

// ---------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------

/** PATCH /api/admin/businesses/:businessId: business details, notes and review flags */
async function updateBusiness(adminId, businessId, { expectedUpdatedAt, ...data }) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const business = await lockBusiness(tx, businessId);
    ensureNotClaimed(business);
    if (!sameInstant(business.updatedAt, expectedUpdatedAt)) throw staleError(business.updatedAt);

    const changed = Object.keys(data).filter((field) =>
      field === "adminFlags"
        ? [...business.adminFlags].sort().join(",") !== [...data.adminFlags].sort().join(",")
        : (business[field] ?? null) !== (data[field] ?? null)
    );
    if (changed.length === 0) return readBusiness(businessId, tx);

    const update = Object.fromEntries(changed.map((field) => [field, data[field]]));
    const updated = await tx.providerProfile.update({ where: { id: businessId }, data: update, select: businessSelect });

    await writeAudit(tx, actor, "BUSINESS_UPDATED", {
      business: updated,
      reason: changed.includes("adminFlags") ? "Business details and review flags updated" : "Business details updated",
      details: {
        changed,
        ...(changed.includes("adminFlags") ? { flagsBefore: business.adminFlags, flagsAfter: updated.adminFlags } : {}),
      },
    });
    return readBusiness(businessId, tx);
  });
}

/** POST /api/admin/businesses/:businessId/consent: records (or corrects) the owner's permission */
async function recordConsent(adminId, businessId, { method, date, note, expectedUpdatedAt }) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const business = await lockBusiness(tx, businessId);
    ensureNotClaimed(business);
    if (!sameInstant(business.updatedAt, expectedUpdatedAt)) throw staleError(business.updatedAt);

    const updated = await tx.providerProfile.update({
      where: { id: businessId },
      data: {
        consentMethod: method,
        consentDate: date,
        consentNote: note ?? null,
        consentRecordedAt: new Date(),
        consentRecordedById: actor.id,
        consentRecordedByName: actor.name,
      },
      select: businessSelect,
    });
    await writeAudit(tx, actor, "BUSINESS_CONSENT_RECORDED", {
      business: updated,
      reason: `Owner's permission recorded (${method}, ${toDateOnly(date)})`,
      details: { consentMethod: method, consentDate: toDateOnly(date), previousMethod: business.consentMethod || null },
    });
    return readBusiness(businessId, tx);
  });
}

async function findManagedListing(tx, businessId, listingId) {
  const listing = await tx.listing.findFirst({ where: { id: listingId, providerProfileId: businessId }, select: reviewSelect });
  if (!listing) throw ApiError.notFound("Listing not found");
  return listing;
}

/**
 * PATCH /api/admin/businesses/:businessId/listings/:listingId
 * Same rules as a provider edit: a content change to an APPROVED listing sends it back to
 * PENDING, and a listing in review must stay complete (directory standard).
 */
async function updateManagedListing(adminId, businessId, listingId, { expectedUpdatedAt, ...data }) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const business = await lockBusiness(tx, businessId);
    ensureNotClaimed(business);
    const existing = await findManagedListing(tx, businessId, listingId);
    if (!sameInstant(existing.updatedAt, expectedUpdatedAt)) {
      throw ApiError.conflict("This listing was changed after you opened it. Reload it and try again.", {
        stale: true,
        currentUpdatedAt: existing.updatedAt.toISOString(),
      });
    }

    const changed = Object.keys(data).filter((field) => !isSameValue(field, existing, data[field]));
    if (changed.length === 0) return readBusiness(businessId, tx);
    if (changed.includes("categoryId")) await ensureActiveCategory(data.categoryId, tx);

    const finalValue = (field) => (field in data ? data[field] : existing[field]);
    if (!finalValue("titleEn") && !finalValue("titleAr")) {
      throw ApiError.validation(
        [{ location: "body", field: "titleEn", message: "Enter the business name in English or Arabic" }],
        "Enter the business name in English or Arabic"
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

    const contentChanged = changed.some((field) => CONTENT_FIELDS.includes(field) || field === "websiteUrl");
    const update = Object.fromEntries(changed.map((field) => [field, data[field]]));
    if (contentChanged && existing.status === "APPROVED") update.status = "PENDING";

    const listing = await tx.listing.update({ where: { id: listingId }, data: update, select: reviewSelect });
    if (listing.status === "PENDING" || listing.status === "APPROVED") {
      const missing = findMissingForManaged(listing, listing.providerProfile);
      if (missing.length > 0) {
        throw ApiError.validation(missing, "A listing in review must stay complete. Fill in the required fields or undo the change.");
      }
    }

    await writeAudit(tx, actor, "BUSINESS_UPDATED", {
      business,
      reason: update.status === "PENDING" ? "Listing updated (sent back to review)" : "Listing updated",
      details: { listingId, changed },
    });
    return readBusiness(businessId, tx);
  });
}

/** POST /api/admin/businesses/:businessId/listings/:listingId/submit: DRAFT / REJECTED -> PENDING */
async function submitManagedListing(adminId, businessId, listingId, { expectedUpdatedAt }) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const business = await lockBusiness(tx, businessId);
    ensureNotClaimed(business);
    const listing = await findManagedListing(tx, businessId, listingId);

    if (listing.status !== "DRAFT" && listing.status !== "REJECTED") {
      throw ApiError.conflict(
        listing.status === "PENDING" ? "This listing is already waiting for review" : "Only draft or rejected listings can be sent to review",
        { status: listing.status }
      );
    }
    if (!sameInstant(listing.updatedAt, expectedUpdatedAt)) {
      throw ApiError.conflict("This listing was changed after you opened it. Reload it and try again.", {
        stale: true,
        currentUpdatedAt: listing.updatedAt.toISOString(),
      });
    }
    const missing = findMissingForManaged(listing, listing.providerProfile);
    if (missing.length > 0) throw ApiError.validation(missing, "Complete the required fields before sending this listing to review");

    const { count } = await tx.listing.updateMany({
      where: { id: listingId, status: listing.status, updatedAt: listing.updatedAt },
      data: { status: "PENDING" },
    });
    if (count === 0) throw ApiError.conflict("This listing was changed at the same time. Please try again.", { stale: true });

    await writeAudit(tx, actor, "BUSINESS_UPDATED", {
      business,
      reason: "Listing sent to review",
      details: { listingId, changed: ["status"], from: listing.status, to: "PENDING" },
    });
    return readBusiness(businessId, tx);
  });
}

// ---------------------------------------------------------------------------
// Transfer to the real owner's account
// ---------------------------------------------------------------------------

/**
 * POST /api/admin/businesses/:businessId/transfer
 * The owner registered a PROVIDER account themselves (their own email and password). After
 * checking their identity offline, the admin moves this business's listings to that
 * account's provider profile. The listings keep their status; from then on they are the
 * owner's own listings (provider rules, bookings enabled). The business record stays.
 */
async function transferBusiness(adminId, businessId, { providerEmail, reason, expectedUpdatedAt }) {
  return prisma.$transaction(async (tx) => {
    const actor = await loadActor(tx, adminId);
    const business = await lockBusiness(tx, businessId);
    ensureNotClaimed(business);
    if (!sameInstant(business.updatedAt, expectedUpdatedAt)) throw staleError(business.updatedAt);

    const owner = await tx.user.findFirst({
      where: { email: { equals: providerEmail, mode: "insensitive" } },
      select: { id: true, name: true, email: true, role: true, isBlocked: true },
    });
    if (!owner) throw ApiError.notFound("No account uses this email. The owner must register a provider account first.");
    // Lock the owner's account too, so it cannot be blocked or changed half-way through
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${owner.id} FOR UPDATE`;
    if (owner.role !== "PROVIDER") {
      throw ApiError.conflict("This account is not a provider account", { notProvider: true, role: owner.role });
    }
    if (owner.isBlocked) throw ApiError.conflict("This account is suspended", { blocked: true });

    let target = await tx.providerProfile.findUnique({ where: { userId: owner.id }, select: { id: true } });
    if (!target) {
      target = await tx.providerProfile.create({
        data: { userId: owner.id, businessName: business.businessName },
        select: { id: true },
      });
    }

    const moving = await tx.listing.findMany({ where: { providerProfileId: businessId }, select: { id: true } });
    const ownerCount = await tx.listing.count({ where: { providerProfileId: target.id } });
    if (ownerCount + moving.length > MAX_LISTINGS_PER_PROVIDER) {
      throw ApiError.conflict(`A provider can have at most ${MAX_LISTINGS_PER_PROVIDER} listings`);
    }

    await tx.listing.updateMany({ where: { providerProfileId: businessId }, data: { providerProfileId: target.id } });
    const updated = await tx.providerProfile.update({
      where: { id: businessId },
      data: { claimedAt: new Date(), claimedByName: actor.name, claimedIntoProfileId: target.id },
      select: businessSelect,
    });

    await writeAudit(tx, actor, "BUSINESS_TRANSFERRED", {
      business: updated,
      reason,
      targetUser: owner,
      details: { toProviderProfileId: target.id, listingIds: moving.map((l) => l.id) },
    });
    return readBusiness(businessId, tx);
  });
}

module.exports = {
  MANAGED,
  businessSelect,
  createManagedBusiness,
  listBusinesses,
  getBusiness,
  createBusiness,
  updateBusiness,
  recordConsent,
  updateManagedListing,
  submitManagedListing,
  transferBusiness,
};
