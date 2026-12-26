const config = require("../config/env");
const { prisma } = require("../lib/prisma");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt, MAX_MESSAGES } = require("./ai/prompt");
const { inventsPrice } = require("./ai/priceGuard");
const { claimsBooking } = require("./ai/bookingGuard");
const { applyUpdates, parseModelOutput, isArabic, mostlyArabic, languageOf } = require("./ai/details");
const { listingsFor } = require("./ai/suggestions");
const { introFor } = require("./ai/named");
const { readRequest } = require("./ai/intent");
const { tidyReply, dropPointer, askForService } = require("./ai/tidy");
const { PUBLIC_LISTING_WHERE } = require("./marketplace.service");
const { ApiError } = require("../utils/ApiError");

const HISTORY_LIMIT = 50;

const GONE = { ar: "الإعلانات اللي كانت هون ما عادت متاحة.", en: "The listings shown here are no longer available." };

// Used when no reply could even be read
const TRY_AGAIN = { ar: "ما زبط الرد هالمرة، جرّب كمان مرة.", en: "That reply did not come through, please try again." };

// Used when a model's reply had to be rejected
const NO_PRICES = {
  ar: "الأسعار الحقيقية كلها على صفحة «استكشف». ولما تحكيلي شو الخدمة بتطلعلك البطاقات تحت.",
  en: "All real prices are on the Explore page. Name a service and its cards show below.",
};
const NO_BOOKING = {
  ar: "ما بحجز لحالي. لما تطلعلك بطاقة الخدمة اكبس «احجز» وأكد الطلب بنفسك، وبتتابعه من «حجوزاتي».",
  en: "I don't book by myself. When a service card shows, press Book and confirm the request; follow it in My bookings.",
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
  const current = (groups) => groups?.map((group) => {
    const listings = group.listings.filter((l) => visible.has(l.id));
    // A line about cards must not outlive all of them
    const gone = group.listings.length && !listings.length;
    return { ...group, listings, note: gone ? GONE[isArabic(group.note) ? "ar" : "en"] : group.note };
  });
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
  // In the language the conversation is in, which may not be the app's
  const last = await prisma.chatMessage.findFirst({ where: { userId, role: "USER" }, orderBy: [{ createdAt: "desc" }] });
  const content =
    (last ? isArabic(last.content) : language === "ar")
      ? `انبعت طلب الحجز بتاريخ ${date}. هلأ بانتظار رد صاحب المكان، وبتتابعه من «حجوزاتي».`
      : `Your booking request for ${date} was sent. It waits for the provider's reply; follow it in My bookings.`;
  // One line per booking, however often the page asks
  const id = `booked_${bookingId}`;
  await prisma.chatMessage.upsert({ where: { id }, create: { id, userId, role: "ASSISTANT", content }, update: {} });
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

// -> { reply, details } or null when no model could answer
async function answer(messages, language, known, bookings) {
  const now = new Date();
  let accepted;
  let claimed = false;
  let unpriced = false;
  const replyIn = languageOf(messages.at(-1).content, language);
  // Latin letters with digits inside words is Arabic typed in Latin ("7ajez"): Arabic is right then
  const english = replyIn === "en" && !/[a-z][235679][a-z]|\b[235679][a-z]{2}/i.test(messages.at(-1).content);
  let rejected;
  const request = readRequest(messages.at(-1).content);
  const result = await router.complete(
    [{ role: "system", content: systemPrompt({ language, replyIn, now, details: known, bookings }) }, ...trimHistory(messages)],
    {
      accept: (text) => {
        const output = parseModelOutput(text);
        if (!output) return false;
        // A service named in the message is recorded even when the model missed it
        // A model list that shares nothing with the words ("بيزين" read as catering) is dropped.
        // A hall alone proves nothing: it is often just where the other service happens.
        const theirServices = Array.isArray(output.updates.addServices) ? output.updates.addServices : [];
        const misread =
          request.services.some((slug) => slug !== "venues") && !theirServices.some((slug) => request.services.includes(slug));
        const named = [...new Set([...(misread ? [] : theirServices), ...request.services])];
        const updates = { ...output.updates, addServices: named };
        if (!named.length) delete updates.addServices;
        const details = applyUpdates(known, updates, now, messages.at(-1).content);
        rejected = { details, updates };
        const reply = tidyReply(output.reply, updates.addServices);
        // The user's budget may have been said in words ("ألف ونص"), so it counts as theirs
        const theirs = details.budget ? [...messages, { role: "user", content: String(details.budget) }] : messages;
        // Models drift into Arabic on an English conversation
        if (english && mostlyArabic(reply)) return false;
        if (claimsBooking(reply, bookings)) {
          claimed = true;
          return false;
        }
        if (inventsPrice(reply, theirs)) {
          unpriced = true;
          return false;
        }
        accepted = { reply, details, updates };
        return true;
      },
    }
  );
  if (!result) return null;
  if (accepted) return accepted;
  const fallback = claimed ? NO_BOOKING : unpriced ? NO_PRICES : TRY_AGAIN;
  return { details: known, ...rejected, reply: fallback[replyIn] };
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
    const { groups: suggestions } = await listingsFor(wanted, request, applyUpdates(known, wanted, new Date(), message), message, languageOf(message, language));
    return { reply: null, mode: "unavailable", details: known, suggestions };
  }
  const { reply: text, details, updates } = result;
  const replyIn = languageOf(message, language);
  const { named, groups: suggestions } = await listingsFor(updates || {}, readRequest(message), details, message, mostlyArabic(text) ? "ar" : replyIn === "ar" ? "ar" : "en");
  const empty = suggestions.length && suggestions.every((group) => !group.listings.length);
  // About a listing named by the user the model can only guess: the facts under the reply answer
  const said = named ? introFor(message, replyIn) : empty ? dropPointer(text) : suggestions.length ? text : askForService(text);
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
