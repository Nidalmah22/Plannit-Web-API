
// services/events.service.js
// Business logic for events. Every query is limited to the logged-in user's events,
// so another user's event always behaves as "not found" (404).

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { buildPaginationMeta } = require("../utils/response");

// Fields returned in event lists
const eventListSelect = {
  id: true,
  title: true,
  eventType: true,
  date: true,
  location: true,
  createdAt: true,
  updatedAt: true,
};

// Fields returned for a single event
const eventDetailSelect = {
  ...eventListSelect,
  budget: {
    select: { id: true, totalAmount: true, currency: true },
  },
  _count: {
    select: { tasks: true, guests: true, expenses: true },
  },
};

// Turns Prisma's _count into a cleaner "counts" object
function formatEventDetail(event) {
  const { _count, budget, ...rest } = event;
  return {
    ...rest,
    budget: budget || null,
    counts: {
      tasks: _count ? _count.tasks : 0,
      guests: _count ? _count.guests : 0,
      expenses: _count ? _count.expenses : 0,
    },
  };
}

function startOfTodayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// Throws 404 unless the event exists AND belongs to the user
async function ensureEventOwned(userId, eventId) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, userId },
    select: { id: true },
  });

  if (!event) {
    throw ApiError.notFound("Event not found");
  }

  return event;
}

// List the user's events with optional filters and pagination.
async function listEvents(userId, { type, when, search, page, limit }) {
  const conditions = [{ userId }];

  if (type) {
    conditions.push({ eventType: type });
  }

  if (search) {
    conditions.push({
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { location: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  let orderBy = [{ date: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }];

  if (when === "upcoming") {
    conditions.push({ OR: [{ date: { gte: startOfTodayUtc() } }, { date: null }] });
  } else if (when === "past") {
    conditions.push({ date: { lt: startOfTodayUtc() } });
    orderBy = [{ date: "desc" }, { createdAt: "desc" }];
  }

  const where = { AND: conditions };

  const [events, total] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      select: eventListSelect,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

async function getEvent(userId, eventId) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, userId },
    select: eventDetailSelect,
  });

  if (!event) {
    throw ApiError.notFound("Event not found");
  }

  return formatEventDetail(event);
}

async function createEvent(userId, data) {
  const event = await prisma.event.create({
    data: { ...data, userId },
    select: eventDetailSelect,
  });

  return formatEventDetail(event);
}

async function updateEvent(userId, eventId, data) {
  await ensureEventOwned(userId, eventId);

  const event = await prisma.event.update({
    where: { id: eventId },
    data,
    select: eventDetailSelect,
  });

  return formatEventDetail(event);
}

// The database deletes the event's budget, expenses, tasks and guests with it
async function deleteEvent(userId, eventId) {
  await ensureEventOwned(userId, eventId);
  await prisma.event.delete({ where: { id: eventId } });
}

module.exports = {
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  ensureEventOwned,
};
