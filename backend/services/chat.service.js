const config = require("../config/env");
const { prisma } = require("../lib/prisma");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt, MAX_MESSAGES } = require("./ai/prompt");
const { inventsPrice } = require("./ai/priceGuard");
const { claimsBooking } = require("./ai/bookingGuard");
const { applyUpdates, parseModelOutput, cityKey } = require("./ai/details");
const { rank, wantedServices, noteFor, costOf, totalNote } = require("./ai/recommend");
const { readRequest } = require("./ai/intent");
const { tidyReply, dropPointer } = require("./ai/tidy");
const { searchPublicListings, listActiveCategories, PUBLIC_LISTING_WHERE } = require("./marketplace.service");
const { ApiError } = require("../utils/ApiError");

const HISTORY_LIMIT = 50;

// Used when a model's reply had to be rejected
const NO_PRICES = {
  ar: "الأسعار الحقيقية كلها على صفحة «استكشف». ولما تحكيلي شو الخدمة بتطلعلك البطاقات تحت.",
  en: "All real prices are on the Explore page. Name a service and its cards show below.",
};
const NO_BOOKING = {
  ar: "ما بحجز لحالي. اكبس «احجز» على البطاقة وأكد الطلب بنفسك، وبتتابعه من «حجوزاتي».",
  en: "I don't book by myself. Press Book on a card and confirm the request; follow it in My bookings.",
};

const targets = buildTargets(config.ai);
const router = createRouter(targets);

if (!targets.length && !config.isTest) {
  console.warn("[ai] no AI provider key is set: chat will answer 'unavailable'");
}

// The newest `limit` messages of one account, oldest first
async function recentMessages(userId, limit) {
  const rows = await prisma.chatMessage.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.reverse().map((row) => ({
    id: row.id,
    role: row.role.toLowerCase(),
    content: row.content,
    createdAt: row.createdAt,
    updates: row.updates || undefined,
    suggestions: row.suggestions || undefined,
  }));
}

async function savedDetails(userId) {
  const row = await prisma.chatEventMemory.findUnique({ where: { userId } });
  return row?.details || {};
}

async function history(userId) {
  const [messages, details] = await Promise.all([recentMessages(userId, HISTORY_LIMIT), savedDetails(userId)]);
  // Old cards are shown only while their listing is still public
  const ids = messages.flatMap((m) => m.suggestions || []).flatMap((group) => group.listings.map((l) => l.id));
  const rows = ids.length
    ? await prisma.listing.findMany({ where: { ...PUBLIC_LISTING_WHERE, id: { in: ids } }, select: { id: true } })
    : [];
  const visible = new Set(rows.map((row) => row.id));
  const current = (groups) => groups?.map((group) => ({ ...group, listings: group.listings.filter((l) => visible.has(l.id)) }));
  return { messages: messages.map(({ updates, suggestions, ...message }) => ({ ...message, suggestions: current(suggestions) })), details };
}

// The line the chat shows after a request was sent. Written here, from the stored booking,
// so it survives a reload; it names no listing because the chat history is read by the model.
async function noteBooking(userId, { bookingId, language }) {
  const booking = await prisma.bookingRequest.findFirst({
    where: { id: bookingId, customerId: userId },
    select: { eventDate: true },
  });
  if (!booking) throw ApiError.notFound("Booking not found");
  const date = booking.eventDate.toISOString().slice(0, 10);
  const content =
    language === "ar"
      ? `انبعت طلب الحجز بتاريخ ${date}. هلأ بانتظار رد صاحب المكان، وبتتابعه من «حجوزاتي».`
      : `Your booking request for ${date} was sent. It waits for the provider's reply; follow it in My bookings.`;
  const saved = await prisma.chatMessage.findFirst({ where: { userId, role: "ASSISTANT", content } });
  if (!saved) await prisma.chatMessage.create({ data: { userId, role: "ASSISTANT", content } });
}

async function clear(userId) {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany({ where: { userId } }),
    prisma.chatEventMemory.deleteMany({ where: { userId } }),
  ]);
}

// Where the user's latest booking requests stand, so the chat can answer "what happened?"
async function bookingsOf(userId) {
  const rows = await prisma.bookingRequest.findMany({
    where: { customerId: userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 3,
    select: { status: true, eventDate: true },
  });
  return rows.map((row) => ({ status: row.status, date: row.eventDate.toISOString().slice(0, 10) }));
}

// Halls that already have an accepted booking on that day
async function takenHalls(date) {
  if (!date) return new Set();
  const rows = await prisma.bookingRequest.findMany({
    where: { status: "ACCEPTED", eventDate: new Date(date), listingId: { not: null } },
    select: { listingId: true },
  });
  return new Set(rows.map((row) => row.listingId));
}

const ALL_TAKEN = { ar: "كل القاعات المطابقة محجوزة بهداك اليوم. جرّب تاريخ تاني.", en: "Every matching hall is booked that day. Try another date." };

// Real listings for what this message was looking for, one group for each service
async function suggestionsFor(updates, request, details, language) {
  let services = wantedServices(updates, details);
  if (!services.length && request.show) services = (details.services || []).slice(0, 2);
  if (!services.length) return [];
  const [{ categories }, taken] = await Promise.all([listActiveCategories(), takenHalls(details.date)]);
  const search = async (slug) => {
    const { listings } = await searchPublicListings({ category: slug, page: 1, limit: 200 });
    const free = slug === "venues" ? listings.filter((l) => !taken.has(l.id)) : listings;
    // Booked out where the user wants it: say that, rather than offering another city
    const inCity = (list) => list.filter((l) => !details.city || cityKey(l.city) === details.city);
    const allTaken = inCity(listings).length > 0 && !inCity(free).length;
    return { listings: allTaken ? [] : free, allTaken };
  };
  const groups = await Promise.all(
    services.map(async (slug) => {
      const category = categories.find((c) => c.slug === slug) || { slug, nameAr: slug, nameEn: slug };
      const { listings, allTaken } = await search(slug);
      const found = rank(listings, details);
      const note = allTaken ? ALL_TAKEN[language] : noteFor(found, details, category, language);
      return { category: slug, note, listings: found.listings };
    })
  );
  // The total counts every service of the event, not only the ones shown now
  const cheapest = await Promise.all(
    (details.services || []).map(async (slug) => {
      const costs = (await search(slug)).listings.map((l) => costOf(l, details.guests)).filter((c) => c !== null);
      return costs.length ? Math.min(...costs) : null;
    })
  );
  const total = totalNote(cheapest.filter((c) => c !== null), details.budget, language);
  if (total) groups.at(-1).note += `\n${total}`;
  return groups;
}

// The answer still goes out if the listings cannot be read. Card lines speak the language of `text`.
const listingsFor = (updates, request, details, text) =>
  suggestionsFor(updates, request, details, /[\u0600-\u06FF]/.test(text) ? "ar" : "en").catch((error) => {
    console.error("[ai] listings lookup failed:", error.message);
    return [];
  });

// -> { reply, details } or null when no model could answer
async function answer(messages, language, known, bookings) {
  const now = new Date();
  let accepted;
  let claimed = false;
  let rejected;
  const request = readRequest(messages.at(-1).content);
  const result = await router.complete(
    [{ role: "system", content: systemPrompt({ language, now, details: known, bookings }) }, ...trimHistory(messages)],
    {
      accept: (text) => {
        const output = parseModelOutput(text);
        if (!output) return false;
        // A service named in the message is recorded even when the model missed it
        // A model list that shares nothing with the words ("بيزين" read as catering) is dropped
        const theirServices = output.updates.addServices || [];
        const misread = request.services.length && !theirServices.some((slug) => request.services.includes(slug));
        const named = [...new Set([...(misread ? [] : theirServices), ...request.services])];
        const updates = named.length ? { ...output.updates, addServices: named } : output.updates;
        const details = applyUpdates(known, updates, now, messages.at(-1).content);
        rejected = { details, updates };
        const reply = tidyReply(output.reply, updates.addServices);
        // The user's budget may have been said in words ("ألف ونص"), so it counts as theirs
        const theirs = details.budget ? [...messages, { role: "user", content: String(details.budget) }] : messages;
        if (claimsBooking(reply)) {
          claimed = true;
          return false;
        }
        if (inventsPrice(reply, theirs)) return false;
        accepted = { reply, details, updates };
        return true;
      },
    }
  );
  if (!result) return null;
  if (accepted) return accepted;
  const wroteArabic = /[\u0600-\u06FF]/.test(messages.at(-1).content);
  return { details: known, ...rejected, reply: (claimed ? NO_BOOKING : NO_PRICES)[wroteArabic ? "ar" : language] };
}

async function reply(userId, { message, language }) {
  const [earlier, known, bookings] = await Promise.all([
    recentMessages(userId, MAX_MESSAGES - 1),
    savedDetails(userId),
    bookingsOf(userId),
  ]);
  const result = await answer([...earlier, { role: "user", content: message }], language, known, bookings);
  // Saved only with its answer: a failed message can be sent again without repeating it
  if (!result) {
    // The listings asked for do not depend on a model
    const request = readRequest(message);
    const wanted = request.services.length ? { addServices: request.services } : {};
    const suggestions = await listingsFor(wanted, request, applyUpdates(known, wanted, new Date(), message), message);
    return { reply: null, mode: "unavailable", details: known, suggestions };
  }
  const { reply: text, details, updates } = result;
  const suggestions = await listingsFor(updates || {}, readRequest(message), details, text);
  const empty = suggestions.length && suggestions.every((group) => !group.listings.length);
  const said = empty ? dropPointer(text) : text;
  const now = Date.now();
  await prisma.$transaction([
    prisma.chatMessage.createMany({
      data: [
        { userId, role: "USER", content: message, createdAt: new Date(now) },
        { userId, role: "ASSISTANT", content: said, updates, suggestions, createdAt: new Date(now + 1) },
      ],
    }),
    prisma.chatEventMemory.upsert({
      where: { userId },
      create: { userId, details },
      update: { details },
    }),
  ]);
  return { reply: said, mode: "live", details, suggestions };
}

module.exports = { history, clear, reply, noteBooking, NO_PRICES };
