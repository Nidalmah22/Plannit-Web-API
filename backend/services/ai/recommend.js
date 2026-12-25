// Real listings for what the user is looking for. The server searches and does the
// arithmetic; listing text never reaches a model, so a listing cannot steer the chat.
const { cityKey, CITY_AR } = require("./details");

const SHOWN = 3;
const SEARCH_FIELDS = ["addServices", "city", "budget", "guests", "date"];

/** The services to look up after this message: the ones it named, or all if it changed the search. */
function wantedServices(updates, details) {
  const known = details.services || [];
  const named = (updates.addServices || []).filter((s) => known.includes(s));
  if (named.length) return named.slice(0, 2);
  return SEARCH_FIELDS.some((field) => updates[field] != null) ? known.slice(0, 2) : [];
}

// What the service would cost, or null when the listing does not say
function costOf(listing, guests) {
  if (listing.pricingType === "CUSTOM_QUOTE" || listing.pricingType === "PER_HOUR") return null;
  const amount = listing.priceAmount ?? listing.priceMin;
  if (amount == null) return null;
  if (listing.pricingType !== "PER_PERSON") return Number(amount);
  return guests ? Number(amount) * guests : null;
}

/** @returns {{status: string, listings: object[]}} up to three, each with `over` (JOD above budget) */
function rank(listings, { city, guests, budget }) {
  if (!listings.length) return { status: "none", listings: [] };
  const inCity = city ? listings.filter((l) => cityKey(l.city) === city) : listings;
  let pool = inCity.length ? inCity : listings;
  let status = inCity.length ? "found" : "other_city";

  const fits = pool.filter((l) => !guests || !l.capacity || l.capacity >= guests);
  if (!fits.length) {
    const largest = [...pool].sort((a, b) => b.capacity - a.capacity).slice(0, SHOWN);
    const dearer = (cost) => (budget && cost !== null && cost > budget ? cost - budget : null);
    return { status: "too_small", listings: largest.map((l) => ({ ...l, over: dearer(costOf(l, guests)) })) };
  }

  const priced = fits.map((l) => ({ ...l, cost: costOf(l, guests) })).sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity));
  let chosen = priced;
  if (budget) {
    const within = priced.filter((l) => l.cost !== null && l.cost <= budget);
    const above = priced.filter((l) => l.cost !== null && l.cost > budget);
    if (within.length) chosen = within;
    else if (above.length) chosen = above;
    if (status === "found") status = within.length ? "within" : above.length ? "nearest" : "found";
  }
  return {
    status,
    listings: chosen.slice(0, SHOWN).map(({ cost, ...l }) => ({ ...l, over: budget && cost > budget ? cost - budget : null })),
  };
}

/** One honest line above the cards. */
function noteFor({ status, listings }, { city, budget, guests }, category, language) {
  const ar = language === "ar";
  const name = ar ? category.nameAr : category.nameEn;
  const place = city ? (ar ? ` ب${CITY_AR[city]}` : ` in ${city[0].toUpperCase()}${city.slice(1)}`) : "";
  const over = listings[0]?.over;
  if (status === "none") return ar ? `لسا ما في إعلانات بقسم «${name}» على الموقع.` : `There are no listings under ${name} yet.`;
  if (status === "other_city") return ar ? `ما في إشي بقسم «${name}»${place} هلأ. هاي من مدن تانية:` : `Nothing under ${name}${place} yet. These are in other cities:`;
  if (status === "too_small") {
    const dear = over ? (ar ? ` وكمان أعلى من ميزانيتك بـ ${over} دينار.` : ` They are also ${over} JOD over your budget.`) : "";
    return (ar ? `ما في إشي${place} بيساع ${guests}. هاي أكبر الخيارات بقسم «${name}»:` : `Nothing${place} holds ${guests}. These are the largest under ${name}:`) + dear;
  }
  if (status === "within") return ar ? `من «${name}»${place} ضمن ميزانيتك (${budget} دينار):` : `${name}${place} within your ${budget} JOD:`;
  if (status === "nearest") {
    return ar
      ? `ما في إشي${place} ضمن ${budget} دينار. أقرب سعر أعلى بـ ${over} دينار:`
      : `Nothing under ${name}${place} within ${budget} JOD. The nearest is ${over} JOD more:`;
  }
  return ar ? `هاي من «${name}»${place}:` : `${name}${place}:`;
}

/**
 * One line when the event has several services: the budget has to cover all of them.
 * `missing` names the services with no price to add, so the sum is never passed off as complete.
 */
function totalNote(cheapest, budget, language, missing = []) {
  if (!budget || !cheapest.length || cheapest.length + missing.length < 2) return "";
  const total = cheapest.reduce((sum, cost) => sum + cost, 0);
  const over = total - budget;
  if (language === "ar") {
    const rest = over > 0 ? `، أعلى من ميزانيتك بـ ${over}` : missing.length ? "" : ` من ميزانيتك ${budget}`;
    const without = missing.length ? `، بدون ${missing.join(" و")} لأنه ما إله سعر متاح` : "";
    return `أرخص مجموع للخدمات مع بعض: ${total} دينار${rest}${without}.`;
  }
  const rest = over > 0 ? `, ${over} over your budget` : missing.length ? "" : ` of your ${budget}`;
  const without = missing.length ? `, without ${missing.join(" and ")}, which has no price to add` : "";
  return `Cheapest total together: ${total} JOD${rest}${without}.`;
}

module.exports = { rank, wantedServices, noteFor, costOf, totalNote };
