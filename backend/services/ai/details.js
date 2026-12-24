// What the assistant remembers about the event being planned. The model reports what the
// user meant; everything here is checked, and dates are computed, before it is stored.
const CITIES = {
  amman: ["عمان", "amman", "3amman", "aman"],
  irbid: ["اربد", "irbid", "irbed", "erbid"],
  zarqa: ["الزرقاء", "الزرقا", "zarqa", "zarka"],
  balqa: ["البلقاء", "السلط", "balqa", "salt", "as-salt"],
  madaba: ["مادبا", "madaba"],
  karak: ["الكرك", "karak", "kerak"],
  tafilah: ["الطفيله", "tafilah", "tafila"],
  maan: ["معان", "maan", "ma'an"],
  aqaba: ["العقبه", "aqaba", "3aqaba"],
  jerash: ["جرش", "jerash", "jarash"],
  ajloun: ["عجلون", "ajloun", "ajlun"],
  mafraq: ["المفرق", "mafraq"],
};
// The occasions of a Jordanian wedding are separate events with their own dates and guests
const EVENT_TYPES = {
  wedding: ["عرس", "زفاف", "فرح"],
  engagement: ["خطوبه"],
  talbeh: ["طلبه", "talba"],
  jaha: ["جاهه"],
  katb_kitab: ["كتب كتاب", "كتب الكتاب", "katb kitab", "katb al kitab"],
  henna: ["حنا", "حناء", "hinna"],
  sahra: ["سهره"],
  ghada: ["غدا", "غداء"],
  graduation: ["تخرج"],
  birthday: ["عيد ميلاد"],
};
// Exactly the categories of the marketplace (prisma/seed.js): the assistant offers nothing else
const SERVICES = [
  "venues", "photography", "videography", "dresses", "menswear", "beauty-makeup", "decor", "catering",
  "cakes-sweets", "flowers", "djs-music", "studios", "planners", "invitations", "transportation",
];
const CITY_AR = {
  amman: "عمّان", irbid: "إربد", zarqa: "الزرقاء", balqa: "البلقاء", madaba: "مادبا", karak: "الكرك",
  tafilah: "الطفيلة", maan: "معان", aqaba: "العقبة", jerash: "جرش", ajloun: "عجلون", mafraq: "المفرق",
};
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DAY_MS = 24 * 60 * 60 * 1000;

// One spelling for comparing: no diacritics, hamza forms or ta marbuta
const fold = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ء$/g, "")
    .trim();

const CITY_BY_NAME = new Map(
  Object.entries(CITIES).flatMap(([key, names]) => [key, ...names].map((name) => [fold(name), key]))
);

const EVENT_BY_NAME = new Map(
  Object.entries(EVENT_TYPES).flatMap(([key, names]) => [key, ...names].map((name) => [fold(name), key]))
);

// An occasion outside the list is kept as written
function eventKey(value) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 40) return null;
  const text = fold(value);
  return EVENT_BY_NAME.get(text) || EVENT_BY_NAME.get(text.replace(/^ال/, "")) || value.trim();
}

function cityKey(name) {
  if (typeof name !== "string") return null;
  const text = fold(name).replace(/^(محافظه|مدينه)\s+/, "");
  // "بإربد" / "بالزرقا" mean "in Irbid" / "in Zarqa"
  const candidates = [text, text.replace(/^ب/, ""), text.replace(/^بال/, "ال")];
  // "الزرقاء الجديدة" and "عمان الغربية" are areas named after their city
  const first = candidates.flatMap((c) => [c, c.split(/\s+/)[0].replace(/ا?ء$/, "ا")]);
  return first.map((c) => CITY_BY_NAME.get(c)).find(Boolean) || null;
}

// Today's date in Amman, as a UTC midnight that day arithmetic is safe on
function ammanToday(now) {
  const text = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Amman", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${text}T00:00:00Z`);
}
const iso = (date) => date.toISOString().slice(0, 10);

/** @param {{weekday?: string, inDays?: number, day?: number, month?: number, year?: number}} meaning */
function resolveDate(meaning, now = new Date()) {
  if (!meaning || typeof meaning !== "object") return null;
  const today = ammanToday(now);
  const { weekday, inDays, day, month, year } = meaning;

  if (Number.isInteger(day) && Number.isInteger(month)) {
    const build = (y) => {
      const date = new Date(Date.UTC(y, month - 1, day));
      return date.getUTCDate() === day && date.getUTCMonth() === month - 1 ? date : null;
    };
    let date = build(Number.isInteger(year) ? year : today.getUTCFullYear());
    if (date && date < today && !Number.isInteger(year)) date = build(today.getUTCFullYear() + 1);
    return date && date >= today && date - today < 1100 * DAY_MS ? iso(date) : null;
  }
  if (typeof weekday === "string") {
    const target = WEEKDAYS.indexOf(weekday.toLowerCase());
    if (target < 0) return null;
    // The next such day after today: "Thursday" said on a Thursday is a week away
    const ahead = ((target - today.getUTCDay() + 6) % 7) + 1;
    return iso(new Date(today.getTime() + ahead * DAY_MS));
  }
  if (Number.isInteger(inDays) && inDays >= 0 && inDays <= 1100) {
    return iso(new Date(today.getTime() + inDays * DAY_MS));
  }
  return null;
}

const wholeNumber = (value, max) => (Number.isInteger(value) && value > 0 && value <= max ? value : null);
const FIELDS = {
  eventType: eventKey,
  city: (v) => cityKey(v),
  guests: (v) => wholeNumber(v, 20000),
  budget: (v) => wholeNumber(v, 10000000),
  date: (v, now) => resolveDate(v, now),
};

// "غدا" is lunch in Jordanian speech; "غداً" with its tanween, "بكرا" and "بكره" are tomorrow
const saysLunchNotTomorrow = (message) =>
  /(^|\s)(و|ب|ال|وال|عال)?غدا(ء)?($|[\s.,!?؟،])/.test(message) && !/بكر[اةه]|tomorrow|bokra|bukra/i.test(message);

/** A field left out is unchanged, null cancels it, an unusable value is ignored. */
function applyUpdates(current, updates, now = new Date(), message = "") {
  if (!updates || typeof updates !== "object") return { ...current };
  const next = updates.reset === true ? {} : { ...current };
  for (const [name, read] of Object.entries(FIELDS)) {
    if (!(name in updates)) continue;
    if (name === "date" && updates.date?.inDays === 1 && saysLunchNotTomorrow(message)) continue;
    if (updates[name] === null) delete next[name];
    else {
      const value = read(updates[name], now);
      if (value !== null) next[name] = value;
    }
  }
  const listed = (v) => (Array.isArray(v) ? v.filter((s) => SERVICES.includes(s)) : []);
  const add = listed(updates.addServices);
  const remove = listed(updates.removeServices);
  if (add.length || remove.length) {
    const services = [...new Set([...(next.services || []), ...add])].filter((s) => !remove.includes(s));
    if (services.length) next.services = services;
    else delete next.services;
  }
  return next;
}

// The first complete {...} in the text, minding braces inside strings
function firstObject(text) {
  const start = text.indexOf("{");
  let depth = 0;
  let inString = false;
  for (let i = start; start >= 0 && i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (char === "\\") i += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && (depth -= 1) === 0) return text.slice(start, i + 1);
  }
  return null;
}

/** @returns {{reply: string, updates: object} | null} null when it cannot be shown */
function parseModelOutput(text) {
  const body = String(text).trim();
  // No JSON at all: an ordinary answer
  if (!body.includes("{") && !body.includes("```")) return body ? { reply: body, updates: {} } : null;
  try {
    const data = JSON.parse(firstObject(body));
    const reply = typeof data.reply === "string" ? data.reply.trim() : "";
    if (!reply) return null;
    return { reply, updates: data.details && typeof data.details === "object" ? data.details : {} };
  } catch {
    return null;
  }
}

const describeDetails = (details) => (Object.keys(details).length ? JSON.stringify(details) : "nothing yet");

const isArabic = (text) => /[\u0600-\u06FF]/.test(text);

module.exports = { isArabic, fold, CITY_AR, cityKey, resolveDate, applyUpdates, parseModelOutput, describeDetails, SERVICES };
