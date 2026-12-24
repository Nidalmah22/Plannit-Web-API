// The listing cards under an answer. Everything here comes from the database: no listing
// text goes to a model, and no price or availability comes from one.
const { prisma } = require("../../lib/prisma");
const { searchPublicListings, listActiveCategories } = require("../marketplace.service");
const { cityKey, isArabic } = require("./details");
const { rank, wantedServices, noteFor, costOf, totalNote } = require("./recommend");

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
  const searched = new Map();
  const search = (slug) => {
    if (!searched.has(slug)) searched.set(slug, load(slug));
    return searched.get(slug);
  };
  const load = async (slug) => {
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
  // The total counts every service of the event, not only the ones shown now, and only
  // listings that fit: cheapest first, so the first card is the cheapest one that does
  const priced = await Promise.all(
    (details.services || []).map(async (slug) => {
      const found = rank((await search(slug)).listings, details);
      const fits = ["within", "nearest", "found"].includes(found.status);
      const category = categories.find((c) => c.slug === slug);
      const name = category ? (language === "ar" ? category.nameAr : category.nameEn) : slug;
      return { name, cost: fits && found.listings[0] ? costOf(found.listings[0], details.guests) : null };
    })
  );
  const total = totalNote(
    priced.filter((p) => p.cost !== null).map((p) => p.cost),
    details.budget,
    language,
    priced.filter((p) => p.cost === null).map((p) => p.name)
  );
  if (total) groups.at(-1).note += `\n${total}`;
  return groups;
}

/**
 * The card groups under an answer. The answer still goes out if the listings cannot be read.
 * Card lines speak the language of `text`.
 */
const listingsFor = (updates, request, details, text) =>
  suggestionsFor(updates, request, details, isArabic(text) ? "ar" : "en").catch((error) => {
    console.error("[ai] listings lookup failed:", error.message);
    return [];
  });

module.exports = { listingsFor };
