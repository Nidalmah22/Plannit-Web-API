// services/booking.service.js
// Booking requests between customers and providers (Phase P2, backend only).
//
// Rules:
// - Only CUSTOMER accounts create requests (enforced by the routes), and only for a listing
//   that is public right now: APPROVED + available + active category (PUBLIC_LISTING_WHERE).
//   A non-public or unknown listing is a plain 404, so hidden listings are not revealed.
// - Listings of admin-managed businesses (no provider account) are public but take no
//   requests: 409 { contactDirectly: true }.
// - The customer comes from the session; the provider is derived from the listing on the
//   server. Neither can be chosen by the client.
// - The listing row is share-locked while the request is created, so a listing cannot be
//   paused, unapproved, re-owned or deleted half-way through; and a per (customer, listing)
//   advisory lock makes the duplicate check safe against double submits.
// - One open request (PENDING or ACCEPTED) per customer, listing and event date.
// - Status transitions (all single conditional updates, so concurrent calls cannot both win):
//     PENDING  -> ACCEPTED | DECLINED   provider of the request
//     PENDING  -> CANCELLED             customer of the request
//     ACCEPTED -> CANCELLED             customer of the request
//   DECLINED and CANCELLED are final. Anything else is 409 with the current status.
// - Someone else's request is always 404 (never 403), so ids cannot be probed.
// - History survives listing deletion: listingId becomes null and the title / provider
//   name snapshots stay.
// - Providers see the customer's name, the message and the phone the customer chose to
//   share; never the customer's account email or user id.
// - Notifications (Phase P4) are written in the same transaction as the change they report:
//   new request -> the listing's provider; accepted / declined -> the customer. A failed or
//   rolled-back change leaves no notification, and each (request, event) is notified once.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { startOfTodayUtc } = require("../utils/dates");
const { PUBLIC_LISTING_WHERE } = require("./marketplace.service");
const { notifyBookingEvent } = require("./notification.service");

const OPEN_STATUSES = ["PENDING", "ACCEPTED"];
const CUSTOMER_CANCELLABLE = ["PENDING", "ACCEPTED"];
// Upper bound on a customer's PENDING requests (anti-spam)
const MAX_PENDING_PER_CUSTOMER = 20;

const notFound = () => ApiError.notFound("Booking request not found");

const toDateOnly = (date) => (date ? date.toISOString().slice(0, 10) : null);

const baseSelect = {
  id: true,
  status: true,
  eventDate: true,
  guestCount: true,
  message: true,
  contactPhone: true,
  providerResponse: true,
  respondedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  listingTitleEn: true,
  listingTitleAr: true,
  providerName: true,
  listingId: true,
};

// Customer view: what they asked, who they asked, the provider's reply
const customerSelect = {
  ...baseSelect,
  listing: {
    select: {
      status: true,
      isAvailable: true,
      category: { select: { isActive: true } },
      providerProfile: { select: { user: { select: { role: true, isBlocked: true } } } },
    },
  },
};

// Provider view: the customer's name only (no email, no user id)
const providerSelect = {
  ...baseSelect,
  customer: { select: { name: true } },
};

function formatCommon(booking) {
  return {
    id: booking.id,
    status: booking.status,
    eventDate: toDateOnly(booking.eventDate),
    guestCount: booking.guestCount,
    message: booking.message,
    contactPhone: booking.contactPhone,
    providerResponse: booking.providerResponse,
    respondedAt: booking.respondedAt,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };
}

function formatForCustomer(booking) {
  const listing = booking.listing;
  return {
    ...formatCommon(booking),
    listing: {
      id: booking.listingId,
      titleEn: booking.listingTitleEn,
      titleAr: booking.listingTitleAr,
      // false once the listing is deleted, paused or no longer approved
      isPublic: Boolean(
        listing &&
          listing.status === "APPROVED" &&
          listing.isAvailable &&
          listing.category?.isActive &&
          listing.providerProfile?.user?.role === "PROVIDER" &&
          !listing.providerProfile.user.isBlocked
      ),
      isDeleted: booking.listingId === null,
    },
    provider: { businessName: booking.providerName },
    canCancel: CUSTOMER_CANCELLABLE.includes(booking.status),
  };
}

function formatForProvider(booking) {
  const pending = booking.status === "PENDING";
  return {
    ...formatCommon(booking),
    listing: {
      id: booking.listingId,
      titleEn: booking.listingTitleEn,
      titleAr: booking.listingTitleAr,
      isDeleted: booking.listingId === null,
    },
    customer: { name: booking.customer?.name || null },
    canAccept: pending && booking.listingId !== null && booking.eventDate >= startOfTodayUtc(),
    canDecline: pending,
  };
}

async function countByStatus(where) {
  const grouped = await prisma.bookingRequest.groupBy({ by: ["status"], where, _count: { _all: true } });
  const counts = { PENDING: 0, ACCEPTED: 0, DECLINED: 0, CANCELLED: 0 };
  for (const row of grouped) counts[row.status] = row._count._all;
  return counts;
}

async function listPage(where, { status, page, limit }, select, format) {
  const filtered = status ? { ...where, status } : where;
  const [total, rows, counts] = await Promise.all([
    prisma.bookingRequest.count({ where: filtered }),
    prisma.bookingRequest.findMany({
      where: filtered,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select,
    }),
    countByStatus(where),
  ]);
  return {
    bookings: rows.map(format),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), counts },
  };
}

/** 409 that tells the client the current status */
const statusConflict = (message, status, extra = {}) => ApiError.conflict(message, { status, ...extra });

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

/** POST /api/bookings */
async function createBooking(customerId, { listingId, eventDate, guestCount, message, contactPhone }) {
  const created = await prisma.$transaction(async (tx) => {
    // Serializes concurrent requests of this customer for this listing (released at commit)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`booking:${customerId}:${listingId}`}, 0))`;
    // Holds the listing as it is until commit (blocks a concurrent unapprove / pause / delete)
    await tx.$queryRaw`SELECT "id" FROM "Listing" WHERE "id" = ${listingId} FOR SHARE`;

    const listing = await tx.listing.findFirst({
      where: { id: listingId, ...PUBLIC_LISTING_WHERE },
      select: {
        id: true,
        titleEn: true,
        titleAr: true,
        capacity: true,
        providerProfileId: true,
        providerProfile: { select: { businessName: true, userId: true, managementType: true } },
      },
    });
    if (!listing) throw ApiError.notFound("Listing not found");
    // Businesses listed by PLANNIT admins have no provider account to receive or answer
    // requests: customers contact them directly until the owner claims the business.
    if (listing.providerProfile.managementType !== "OWNER" || !listing.providerProfile.userId) {
      throw ApiError.conflict(
        "This business does not take booking requests on PLANNIT yet. Please contact them directly.",
        { contactDirectly: true }
      );
    }
    if (listing.providerProfile.userId === customerId) {
      throw ApiError.forbidden("You cannot book your own listing");
    }
    if (listing.capacity != null && guestCount > listing.capacity) {
      throw ApiError.validation(
        [{ field: "guestCount", message: `This listing allows at most ${listing.capacity} guests` }],
        "Guest count exceeds the listing capacity"
      );
    }

    const duplicate = await tx.bookingRequest.findFirst({
      where: { customerId, listingId, eventDate, status: { in: OPEN_STATUSES } },
      select: { id: true, status: true },
    });
    if (duplicate) {
      throw statusConflict("You already have an open request for this listing on this date", duplicate.status, {
        duplicate: true,
        bookingId: duplicate.id,
      });
    }

    const pending = await tx.bookingRequest.count({ where: { customerId, status: "PENDING" } });
    if (pending >= MAX_PENDING_PER_CUSTOMER) {
      throw ApiError.conflict(
        `You can have at most ${MAX_PENDING_PER_CUSTOMER} pending requests. Cancel one or wait for replies.`,
        { limit: MAX_PENDING_PER_CUSTOMER }
      );
    }

    const booking = await tx.bookingRequest.create({
      data: {
        eventDate,
        guestCount,
        message,
        contactPhone: contactPhone ?? null,
        customerId,
        // Derived from the listing, never from the client
        listingId: listing.id,
        providerProfileId: listing.providerProfileId,
        listingTitleEn: listing.titleEn,
        listingTitleAr: listing.titleAr,
        providerName: listing.providerProfile.businessName,
      },
      select: customerSelect,
    });

    // Tell the provider (same transaction: no request, no notification)
    const customer = await tx.user.findUnique({ where: { id: customerId }, select: { name: true } });
    await notifyBookingEvent(tx, "BOOKING_REQUESTED", booking, {
      recipientId: listing.providerProfile.userId,
      customerName: customer?.name,
    });
    return booking;
  });
  return formatForCustomer(created);
}

/** GET /api/bookings */
function listCustomerBookings(customerId, query) {
  return listPage({ customerId }, query, customerSelect, formatForCustomer);
}

/** GET /api/bookings/:bookingId */
async function getCustomerBooking(customerId, bookingId) {
  const booking = await prisma.bookingRequest.findFirst({
    where: { id: bookingId, customerId },
    select: customerSelect,
  });
  if (!booking) throw notFound();
  return formatForCustomer(booking);
}

/** POST /api/bookings/:bookingId/cancel (PENDING or ACCEPTED -> CANCELLED) */
async function cancelBooking(customerId, bookingId) {
  const { count } = await prisma.bookingRequest.updateMany({
    where: { id: bookingId, customerId, status: { in: CUSTOMER_CANCELLABLE } },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
  if (count === 0) {
    const current = await prisma.bookingRequest.findFirst({
      where: { id: bookingId, customerId },
      select: { status: true },
    });
    if (!current) throw notFound();
    throw statusConflict(`A ${current.status.toLowerCase()} request cannot be cancelled`, current.status);
  }
  return getCustomerBooking(customerId, bookingId);
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

/** GET /api/provider/bookings */
function listProviderBookings(profileId, query) {
  return listPage({ providerProfileId: profileId }, query, providerSelect, formatForProvider);
}

/** GET /api/provider/bookings/:bookingId */
async function getProviderBooking(profileId, bookingId) {
  const booking = await prisma.bookingRequest.findFirst({
    where: { id: bookingId, providerProfileId: profileId },
    select: providerSelect,
  });
  if (!booking) throw notFound();
  return formatForProvider(booking);
}

// A hall holds one event a day. Other categories can serve several, so they are not limited.
async function ensureDayFree(tx, profileId, bookingId) {
  const booking = await tx.bookingRequest.findFirst({
    where: { id: bookingId, providerProfileId: profileId, status: "PENDING", listingId: { not: null } },
    select: { listingId: true, eventDate: true, listing: { select: { category: { select: { slug: true } } } } },
  });
  if (booking?.listing?.category.slug !== "venues") return;
  // Serializes two accepts for the same hall and day (released at commit)
  const key = `venue:${booking.listingId}:${toDateOnly(booking.eventDate)}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  const taken = await tx.bookingRequest.count({
    where: { listingId: booking.listingId, eventDate: booking.eventDate, status: "ACCEPTED" },
  });
  if (taken) {
    throw statusConflict("This hall already has an accepted booking on that date", "PENDING", { reason: "DATE_TAKEN" });
  }
}

/**
 * POST /api/provider/bookings/:bookingId/accept|decline (PENDING only).
 * Accepting also needs the listing to still exist and the event date not to have passed.
 */
async function respondToBooking(profileId, bookingId, decision, response) {
  const accept = decision === "ACCEPTED";
  const where = { id: bookingId, providerProfileId: profileId, status: "PENDING" };
  if (accept) {
    where.listingId = { not: null };
    where.eventDate = { gte: startOfTodayUtc() };
  }

  const count = await prisma.$transaction(async (tx) => {
    if (accept) await ensureDayFree(tx, profileId, bookingId);
    const result = await tx.bookingRequest.updateMany({
      where,
      data: { status: decision, respondedAt: new Date(), providerResponse: response ?? null },
    });
    if (result.count === 0) return 0;

    // This call made the PENDING -> ACCEPTED/DECLINED change: tell the customer (same transaction)
    const booking = await tx.bookingRequest.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        customerId: true,
        eventDate: true,
        guestCount: true,
        listingTitleEn: true,
        listingTitleAr: true,
        providerName: true,
        providerResponse: true,
      },
    });
    await notifyBookingEvent(tx, accept ? "BOOKING_ACCEPTED" : "BOOKING_DECLINED", booking, {
      recipientId: booking.customerId,
    });
    return result.count;
  });

  if (count === 0) {
    const current = await prisma.bookingRequest.findFirst({
      where: { id: bookingId, providerProfileId: profileId },
      select: { status: true, listingId: true, eventDate: true },
    });
    if (!current) throw notFound();
    if (current.status !== "PENDING") {
      throw statusConflict(`This request is already ${current.status.toLowerCase()}`, current.status);
    }
    if (accept && current.listingId === null) {
      throw statusConflict("The listing was deleted; this request can only be declined", current.status, {
        reason: "LISTING_DELETED",
      });
    }
    if (accept && current.eventDate < startOfTodayUtc()) {
      throw statusConflict("The event date has passed; this request can only be declined", current.status, {
        reason: "DATE_PASSED",
      });
    }
    // Changed between the update and this read: report it as a conflict
    throw statusConflict("This request changed; reload and try again", current.status);
  }
  return getProviderBooking(profileId, bookingId);
}

module.exports = {
  MAX_PENDING_PER_CUSTOMER,
  createBooking,
  listCustomerBookings,
  getCustomerBooking,
  cancelBooking,
  listProviderBookings,
  getProviderBooking,
  respondToBooking,
};
