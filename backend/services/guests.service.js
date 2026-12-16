// services/guests.service.js
// Guest logic. Every function first checks that the event belongs to the user,
// and guests are always looked up by BOTH guestId and eventId,
// so a guest from another event (or another user) is "not found" (404).
// Every response includes the guest summary for the whole event.

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { ensureEventOwned } = require("./events.service");

// Fields returned for a guest
const guestSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  rsvpStatus: true,
  plusOnes: true,
  createdAt: true,
  updatedAt: true,
};

// Alphabetical, then newest first
const guestOrderBy = [{ name: "asc" }, { createdAt: "desc" }, { id: "desc" }];

/**
 * Counts for ALL guests of the event (filters and search never affect the summary).
 * - total: number of guest records (plus-ones not included)
 * - expectedAttendees: accepted guests + their plus-ones
 * - responseRate: % of guests who answered (accepted or declined), rounded
 * Call only AFTER the event's ownership has been checked.
 */
async function buildGuestSummary(eventId) {
  const groups = await prisma.guest.groupBy({
    by: ["rsvpStatus"],
    where: { eventId },
    _count: { _all: true },
    _sum: { plusOnes: true },
  });

  const byStatus = { PENDING: 0, ACCEPTED: 0, DECLINED: 0 };
  let acceptedPlusOnes = 0;
  let totalPlusOnes = 0;

  for (const group of groups) {
    const count = group._count._all;
    const plusOnes = group._sum.plusOnes || 0;
    if (group.rsvpStatus in byStatus) byStatus[group.rsvpStatus] += count;
    totalPlusOnes += plusOnes;
    if (group.rsvpStatus === "ACCEPTED") acceptedPlusOnes += plusOnes;
  }

  const total = byStatus.PENDING + byStatus.ACCEPTED + byStatus.DECLINED;
  const responded = byStatus.ACCEPTED + byStatus.DECLINED;

  return {
    total,
    accepted: byStatus.ACCEPTED,
    pending: byStatus.PENDING,
    declined: byStatus.DECLINED,
    acceptedPlusOnes,
    totalPlusOnes,
    expectedAttendees: byStatus.ACCEPTED + acceptedPlusOnes,
    responseRate: total > 0 ? Math.round((responded / total) * 100) : 0,
  };
}

async function findGuestOrThrow(eventId, guestId) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, eventId },
    select: { id: true },
  });
  if (!guest) {
    throw ApiError.notFound("Guest not found");
  }
  return guest;
}

// Rejects a second guest with the same email in the same event (case-insensitive).
// Guests without an email are always allowed; the same email may be used in other events.
async function ensureEmailAvailable(eventId, email, excludeGuestId) {
  if (!email) return;
  const where = { eventId, email: { equals: email, mode: "insensitive" } };
  if (excludeGuestId) where.NOT = { id: excludeGuestId };

  const existing = await prisma.guest.findFirst({ where, select: { id: true } });
  if (existing) {
    throw ApiError.conflict("A guest with this email already exists in this event", {
      fields: ["email"],
    });
  }
}

// GET /api/events/:eventId/guests?rsvp=&search=
async function listGuests(userId, eventId, { rsvp, search } = {}) {
  await ensureEventOwned(userId, eventId);

  const where = { eventId };
  if (rsvp) where.rsvpStatus = rsvp;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
    ];
  }

  const [guests, summary] = await Promise.all([
    prisma.guest.findMany({ where, select: guestSelect, orderBy: guestOrderBy }),
    buildGuestSummary(eventId),
  ]);

  return { guests, summary };
}

/**
 * POST /api/events/:eventId/guests
 * @param {{ name: string, email?: string|null, phone?: string|null, plusOnes: number, rsvpStatus: string }} data
 */
async function createGuest(userId, eventId, data) {
  await ensureEventOwned(userId, eventId);
  await ensureEmailAvailable(eventId, data.email);

  const guest = await prisma.guest.create({
    data: {
      eventId,
      name: data.name,
      email: data.email ?? null,
      phone: data.phone ?? null,
      plusOnes: data.plusOnes,
      rsvpStatus: data.rsvpStatus,
    },
    select: guestSelect,
  });
  const summary = await buildGuestSummary(eventId);

  return { guest, summary };
}

// PATCH /api/events/:eventId/guests/:guestId
async function updateGuest(userId, eventId, guestId, data) {
  await ensureEventOwned(userId, eventId);
  await findGuestOrThrow(eventId, guestId);
  if (data.email) {
    await ensureEmailAvailable(eventId, data.email, guestId);
  }

  const guest = await prisma.guest.update({
    where: { id: guestId },
    data,
    select: guestSelect,
  });
  const summary = await buildGuestSummary(eventId);

  return { guest, summary };
}

// DELETE /api/events/:eventId/guests/:guestId
async function deleteGuest(userId, eventId, guestId) {
  await ensureEventOwned(userId, eventId);
  await findGuestOrThrow(eventId, guestId);

  await prisma.guest.delete({ where: { id: guestId } });
  const summary = await buildGuestSummary(eventId);

  return { summary };
}

module.exports = {
  listGuests,
  createGuest,
  updateGuest,
  deleteGuest,
  buildGuestSummary,
};