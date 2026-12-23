// services/adminManage.service.js
// Platform administration (Phase P5): overview statistics, users, providers, a read-only
// view of booking requests, and categories. Only reachable through routes guarded by
// requireAuth + requireRole("ADMIN") (routes/admin.routes.js).
//
// Rules:
// - Everything here reads real database rows; the only write is a category's isActive flag.
// - Account data never includes passwordHash or tokenVersion (explicit selects everywhere).
// - Blocking and role changes are in adminAccounts.service.js (Phase P6); this file only reads.
// - Bookings are read-only for admins: they cannot accept, decline, cancel or edit them.
// - A category is only deactivated when that cannot break existing records: no APPROVED
//   listings (they would vanish from the marketplace), no PENDING listings (they could no
//   longer be approved) and no open (PENDING / ACCEPTED) booking requests. Categories are
//   never created or deleted here.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { recentAuditFor } = require("./adminAccounts.service");

const LISTING_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED"];
const BOOKING_STATUSES = ["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"];
const ROLES = ["CUSTOMER", "PROVIDER", "ADMIN"];
const OPEN_BOOKING_STATUSES = ["PENDING", "ACCEPTED"];
const RECENT_LIMIT = 6;

const zeroCounts = (keys) => Object.fromEntries(keys.map((key) => [key, 0]));
const pageMeta = (page, limit, total, extra = {}) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
  ...extra,
});
const contains = (value) => ({ contains: value, mode: "insensitive" });
const toDateOnly = (date) => (date ? date.toISOString().slice(0, 10) : null);

function countsFrom(rows, keys, field) {
  const counts = zeroCounts(keys);
  for (const row of rows) counts[row[field]] = row._count._all;
  counts.total = keys.reduce((sum, key) => sum + counts[key], 0);
  return counts;
}

/** { [groupValue]: { STATUS: n, ..., total } } from a groupBy over (key, status) */
function nestedCounts(rows, keyField, keys) {
  const result = {};
  for (const row of rows) {
    const bucket = (result[row[keyField]] ||= { ...zeroCounts(keys), total: 0 });
    bucket[row.status] = row._count._all;
    bucket.total += row._count._all;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Shared shapes (no secrets: explicit field lists)
// ---------------------------------------------------------------------------

const userSummarySelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  city: true,
  role: true,
  isBlocked: true,
  blockedAt: true,
  createdAt: true,
  updatedAt: true,
  providerProfile: { select: { id: true, businessName: true } },
};

const bookingSummarySelect = {
  id: true,
  status: true,
  eventDate: true,
  guestCount: true,
  createdAt: true,
  updatedAt: true,
  respondedAt: true,
  cancelledAt: true,
  listingId: true,
  listingTitleEn: true,
  listingTitleAr: true,
  providerName: true,
  providerProfileId: true,
  customer: { select: { id: true, name: true, email: true } },
};

function formatBookingSummary(booking) {
  return {
    id: booking.id,
    status: booking.status,
    eventDate: toDateOnly(booking.eventDate),
    guestCount: booking.guestCount,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    respondedAt: booking.respondedAt,
    cancelledAt: booking.cancelledAt,
    listing: {
      id: booking.listingId,
      titleEn: booking.listingTitleEn,
      titleAr: booking.listingTitleAr,
      isDeleted: booking.listingId === null,
    },
    provider: { profileId: booking.providerProfileId, businessName: booking.providerName },
    customer: booking.customer,
  };
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

/** GET /api/admin/overview */
async function getOverview() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [usersByRole, newUsers, blockedUsers, listingsByStatus, pausedListings, bookingsByStatus, categories, recentUsers, recentBookings] =
    await Promise.all([
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { isBlocked: true } }),
      prisma.listing.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.listing.count({ where: { status: "APPROVED", isAvailable: false } }),
      prisma.bookingRequest.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.category.groupBy({ by: ["isActive"], _count: { _all: true } }),
      prisma.user.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: RECENT_LIMIT,
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      }),
      prisma.bookingRequest.findMany({
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        take: RECENT_LIMIT,
        select: bookingSummarySelect,
      }),
    ]);

  const categoryCounts = { active: 0, inactive: 0 };
  for (const row of categories) categoryCounts[row.isActive ? "active" : "inactive"] = row._count._all;

  return {
    users: { ...countsFrom(usersByRole, ROLES, "role"), newLast7Days: newUsers, blocked: blockedUsers },
    listings: { ...countsFrom(listingsByStatus, LISTING_STATUSES, "status"), pausedApproved: pausedListings },
    bookings: countsFrom(bookingsByStatus, BOOKING_STATUSES, "status"),
    categories: { ...categoryCounts, total: categoryCounts.active + categoryCounts.inactive },
    recentUsers,
    recentBookings: recentBookings.map(formatBookingSummary),
  };
}

// ---------------------------------------------------------------------------
// Users (view-only)
// ---------------------------------------------------------------------------

/** GET /api/admin/users?q=&role=&status=&page=&limit= (newest first) */
async function listUsers({ q, role, status, page, limit }) {
  const search = q ? { OR: [{ name: contains(q) }, { email: contains(q) }] } : {};
  if (status) search.isBlocked = status === "BLOCKED";
  const where = role ? { ...search, role } : search;
  const [total, users, byRole] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: userSummarySelect,
    }),
    prisma.user.groupBy({ by: ["role"], where: search, _count: { _all: true } }),
  ]);
  return { users, meta: pageMeta(page, limit, total, { counts: countsFrom(byRole, ROLES, "role") }) };
}

/** GET /api/admin/users/:userId */
async function getUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...userSummarySelect,
      passwordChangedAt: true,
      blockedReason: true,
      providerProfile: { select: { id: true, businessName: true, city: true, createdAt: true } },
      _count: { select: { events: true } },
    },
  });
  if (!user) throw ApiError.notFound("User not found");

  const profileId = user.providerProfile?.id;
  const [sentByStatus, recentSent, listingsByStatus, receivedByStatus, auditLog] = await Promise.all([
    prisma.bookingRequest.groupBy({ by: ["status"], where: { customerId: userId }, _count: { _all: true } }),
    prisma.bookingRequest.findMany({
      where: { customerId: userId },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 5,
      select: bookingSummarySelect,
    }),
    profileId
      ? prisma.listing.groupBy({ by: ["status"], where: { providerProfileId: profileId }, _count: { _all: true } })
      : [],
    profileId
      ? prisma.bookingRequest.groupBy({ by: ["status"], where: { providerProfileId: profileId }, _count: { _all: true } })
      : [],
    recentAuditFor(userId),
  ]);

  const { _count, ...rest } = user;
  return {
    ...rest,
    eventsCount: _count.events,
    bookingsSent: countsFrom(sentByStatus, BOOKING_STATUSES, "status"),
    recentBookings: recentSent.map(formatBookingSummary),
    auditLog,
    // What the dashboard may offer (the backend enforces the same rules)
    manageable: user.role !== "ADMIN",
    provider: profileId
      ? {
          ...user.providerProfile,
          listings: countsFrom(listingsByStatus, LISTING_STATUSES, "status"),
          bookingsReceived: countsFrom(receivedByStatus, BOOKING_STATUSES, "status"),
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Providers (view-only)
// ---------------------------------------------------------------------------

const providerSelect = {
  id: true,
  businessName: true,
  description: true,
  phone: true,
  city: true,
  address: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true } },
};

/**
 * GET /api/admin/providers?q=&page=&limit= (newest first)
 * Provider ACCOUNTS only; admin-managed businesses (no account) have their own admin
 * pages (/api/admin/businesses).
 */
async function listProviders({ q, page, limit }) {
  const where = {
    managementType: "OWNER",
    ...(q
      ? {
          OR: [
            { businessName: contains(q) },
            { city: contains(q) },
            { user: { name: contains(q) } },
            { user: { email: contains(q) } },
          ],
        }
      : {}),
  };
  const [total, profiles] = await Promise.all([
    prisma.providerProfile.count({ where }),
    prisma.providerProfile.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: providerSelect,
    }),
  ]);

  const ids = profiles.map((profile) => profile.id);
  const [listingRows, bookingRows] = ids.length
    ? await Promise.all([
        prisma.listing.groupBy({
          by: ["providerProfileId", "status"],
          where: { providerProfileId: { in: ids } },
          _count: { _all: true },
        }),
        prisma.bookingRequest.groupBy({
          by: ["providerProfileId", "status"],
          where: { providerProfileId: { in: ids } },
          _count: { _all: true },
        }),
      ])
    : [[], []];
  const listingCounts = nestedCounts(listingRows, "providerProfileId", LISTING_STATUSES);
  const bookingCounts = nestedCounts(bookingRows, "providerProfileId", BOOKING_STATUSES);
  const empty = (keys) => ({ ...zeroCounts(keys), total: 0 });

  return {
    providers: profiles.map((profile) => ({
      ...profile,
      listings: listingCounts[profile.id] || empty(LISTING_STATUSES),
      bookings: bookingCounts[profile.id] || empty(BOOKING_STATUSES),
    })),
    meta: pageMeta(page, limit, total),
  };
}

/** GET /api/admin/providers/:providerId (profile id): profile, account and all listings */
async function getProvider(profileId) {
  const profile = await prisma.providerProfile.findFirst({
    where: { id: profileId, managementType: "OWNER" },
    select: {
      ...providerSelect,
      listings: {
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          titleEn: true,
          titleAr: true,
          status: true,
          isAvailable: true,
          city: true,
          createdAt: true,
          updatedAt: true,
          category: { select: { id: true, slug: true, nameEn: true, nameAr: true, isActive: true } },
          _count: { select: { bookingRequests: true } },
        },
      },
    },
  });
  if (!profile) throw ApiError.notFound("Provider not found");

  const bookingRows = await prisma.bookingRequest.groupBy({
    by: ["status"],
    where: { providerProfileId: profileId },
    _count: { _all: true },
  });
  const listingCounts = zeroCounts(LISTING_STATUSES);
  for (const listing of profile.listings) listingCounts[listing.status] += 1;
  listingCounts.total = profile.listings.length;

  return {
    ...profile,
    listings: profile.listings.map(({ _count, ...listing }) => ({ ...listing, bookingsCount: _count.bookingRequests })),
    listingCounts,
    bookings: countsFrom(bookingRows, BOOKING_STATUSES, "status"),
  };
}

// ---------------------------------------------------------------------------
// Booking requests (read-only)
// ---------------------------------------------------------------------------

/** GET /api/admin/bookings?status=&q=&page=&limit= (newest first) */
async function listBookings({ status, q, page, limit }) {
  const search = q
    ? {
        OR: [
          { listingTitleEn: contains(q) },
          { listingTitleAr: contains(q) },
          { providerName: contains(q) },
          { customer: { name: contains(q) } },
          { customer: { email: contains(q) } },
        ],
      }
    : {};
  const where = status ? { ...search, status } : search;
  const [total, bookings, byStatus] = await Promise.all([
    prisma.bookingRequest.count({ where }),
    prisma.bookingRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: bookingSummarySelect,
    }),
    prisma.bookingRequest.groupBy({ by: ["status"], where: search, _count: { _all: true } }),
  ]);
  return {
    bookings: bookings.map(formatBookingSummary),
    meta: pageMeta(page, limit, total, { counts: countsFrom(byStatus, BOOKING_STATUSES, "status") }),
  };
}

/** GET /api/admin/bookings/:bookingId: details and the history the model records */
async function getBooking(bookingId) {
  const booking = await prisma.bookingRequest.findUnique({
    where: { id: bookingId },
    select: {
      ...bookingSummarySelect,
      message: true,
      contactPhone: true,
      providerResponse: true,
      listing: { select: { status: true, isAvailable: true, city: true } },
      notifications: {
        orderBy: { createdAt: "asc" },
        select: { type: true, createdAt: true, isRead: true, readAt: true },
      },
    },
  });
  if (!booking) throw ApiError.notFound("Booking request not found");

  // History from the timestamps the model keeps (it stores no separate audit log)
  const history = [{ event: "CREATED", at: booking.createdAt }];
  if (booking.respondedAt) {
    // respondedAt is only set by accept / decline; DECLINED is final, so a cancelled request
    // with a response time was accepted first
    history.push({ event: booking.status === "CANCELLED" ? "ACCEPTED" : booking.status, at: booking.respondedAt });
  }
  if (booking.cancelledAt) history.push({ event: "CANCELLED", at: booking.cancelledAt });

  return {
    ...formatBookingSummary(booking),
    message: booking.message,
    contactPhone: booking.contactPhone,
    providerResponse: booking.providerResponse,
    listingState: booking.listing,
    history,
    notifications: booking.notifications,
  };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

const categorySelect = {
  id: true,
  slug: true,
  nameEn: true,
  nameAr: true,
  descriptionEn: true,
  descriptionAr: true,
  isActive: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
};

async function categoryBlockers(categoryId, db = prisma) {
  const [approvedListings, pendingListings, openBookings] = await Promise.all([
    db.listing.count({ where: { categoryId, status: "APPROVED" } }),
    db.listing.count({ where: { categoryId, status: "PENDING" } }),
    db.bookingRequest.count({ where: { listing: { categoryId }, status: { in: OPEN_BOOKING_STATUSES } } }),
  ]);
  return { approvedListings, pendingListings, openBookings };
}
const hasBlockers = (b) => b.approvedListings > 0 || b.pendingListings > 0 || b.openBookings > 0;

/** GET /api/admin/categories: every category (active or not) with listing counts */
async function listCategories() {
  const [categories, rows] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], select: categorySelect }),
    prisma.listing.groupBy({ by: ["categoryId", "status"], _count: { _all: true } }),
  ]);
  const counts = nestedCounts(rows, "categoryId", LISTING_STATUSES);
  return {
    categories: categories.map((category) => ({
      ...category,
      listings: counts[category.id] || { ...zeroCounts(LISTING_STATUSES), total: 0 },
    })),
  };
}

/** GET /api/admin/categories/:categoryId */
async function getCategory(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: categorySelect });
  if (!category) throw ApiError.notFound("Category not found");
  const [rows, blockers] = await Promise.all([
    prisma.listing.groupBy({ by: ["status"], where: { categoryId }, _count: { _all: true } }),
    categoryBlockers(categoryId),
  ]);
  return {
    ...category,
    listings: countsFrom(rows, LISTING_STATUSES, "status"),
    deactivation: { allowed: !hasBlockers(blockers), blockers },
  };
}

/** PATCH /api/admin/categories/:categoryId { isActive } */
async function setCategoryActive(categoryId, isActive) {
  await prisma.$transaction(async (tx) => {
    // Holds the category row so two admins cannot race on it
    const locked = await tx.$queryRaw`SELECT "id", "isActive" FROM "Category" WHERE "id" = ${categoryId} FOR UPDATE`;
    if (locked.length === 0) throw ApiError.notFound("Category not found");
    if (locked[0].isActive === isActive) return;
    if (!isActive) {
      const blockers = await categoryBlockers(categoryId, tx);
      if (hasBlockers(blockers)) {
        throw ApiError.conflict(
          "This category still has approved or pending listings or open booking requests, so it cannot be deactivated",
          { blockers }
        );
      }
    }
    await tx.category.update({ where: { id: categoryId }, data: { isActive } });
  });
  return getCategory(categoryId);
}

module.exports = {
  getOverview,
  listUsers,
  getUser,
  listProviders,
  getProvider,
  listBookings,
  getBooking,
  listCategories,
  getCategory,
  setCategoryActive,
};
