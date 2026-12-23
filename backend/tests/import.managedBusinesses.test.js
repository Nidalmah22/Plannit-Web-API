// Pure tests of the managed-business CSV import rules (no database access).
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCsv, parsePhones, splitLocation, buildRecord, importKeyFor, CONSENT } = require("../scripts/import-managed-businesses");

const categories = new Map(
  ["venues", "decor", "studios", "photography", "dresses", "djs-music", "catering"].map((slug) => [slug, { id: `cat-${slug}`, slug, isActive: true }])
);
const row = (overrides = {}) => {
  const base = ["عمّان", "قاعات أفراح", "Test Hall", "قاعة اختبار", "شارع 1", "0791234567", "4.5 / 100", "دليل خرائط الأعمال", "قاعة أفراح", "https://example.test/a"];
  Object.entries(overrides).forEach(([i, v]) => (base[i] = v));
  return base;
};

test("CSV parser handles quotes, doubled quotes, CRLF and BOM", () => {
  const rows = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,2\n');
  assert.deepEqual(rows, [["a", "b"], ["x, y", 'say "hi"'], ["1", "2"]]);
  assert.throws(() => parseCsv('a,"b\n'), /Unterminated/);
});

test("phones: only valid Jordanian numbers are used; nothing is guessed", () => {
  assert.deepEqual(parsePhones("0795861276 / 0777384405").valid, ["0795861276", "0777384405"]);
  assert.deepEqual(parsePhones("065829419").valid, ["065829419"]);
  const short = parsePhones("079518950");
  assert.deepEqual([short.valid, short.invalid], [[], ["079518950"]]);
  assert.deepEqual(parsePhones("—").valid, []);
  assert.deepEqual(parsePhones("عبر زر Show Number").valid, []);
});

test("location: city-only and service-area text are not used as an address", () => {
  assert.equal(splitLocation("عمّان").location, null);
  assert.equal(splitLocation("يخدم عمّان وإربد").location, null);
  assert.equal(splitLocation("عمّان ويخدم الأردن").location, null);
  assert.equal(splitLocation("شارع وصفي التل 179").location, "شارع وصفي التل 179");
});

test("a clean row becomes a PENDING-ready record with no price, rating or image", () => {
  const rec = buildRecord(row(), 1, categories);
  assert.deepEqual(rec.problems, []);
  assert.deepEqual(rec.flags, []);
  assert.equal(rec.body.listing.pricingType, "CUSTOM_QUOTE");
  assert.equal(rec.body.listing.contactPhone, "0791234567");
  assert.equal(rec.body.listing.websiteUrl, null, "website only from official-site rows");
  for (const field of ["priceAmount", "capacity", "images", "descriptionEn", "descriptionAr"]) assert.equal(field in rec.body.listing, false);
  assert.equal(JSON.stringify(rec.body).includes("4.5"), false, "rating is dropped");
  assert.deepEqual(rec.body.consent, CONSENT);
  assert.equal(CONSENT.method, "IN_PERSON");
  assert.equal(CONSENT.date, "2026-12-23");
  assert.match(CONSENT.note, /No written or signed document/);
});

test("flags: missing/invalid phone, unconfirmed service, details to confirm", () => {
  assert.deepEqual(buildRecord(row({ 5: "—" }), 1, categories).flags, ["NO_PHONE"]);
  assert.deepEqual(buildRecord(row({ 5: "079518950" }), 1, categories).flags, ["INVALID_PHONE"]);
  assert.deepEqual(buildRecord(row({ 8: "استوديو؛ تحقق من باقات الأعراس" }), 1, categories).flags, ["CONFIRM_SERVICE"]);
  assert.deepEqual(buildRecord(row({ 1: "ضيافة وتموين (مرشح يحتاج تحقق)" }), 1, categories).flags, ["CONFIRM_SERVICE"]);
  assert.deepEqual(buildRecord(row({ 8: "موقع مناسبات؛ تحقق من التفاصيل" }), 1, categories).flags, ["CONFIRM_DETAILS"]);
});

test("names, website, unknown values and import keys", () => {
  const arabicOnly = buildRecord(row({ 2: "مزيكا", 3: "مزيكا" }), 1, categories);
  assert.equal(arabicOnly.body.listing.titleEn, null);
  assert.equal(arabicOnly.body.businessName, "مزيكا");
  const official = buildRecord(row({ 7: "موقع رسمي", 9: "https://taj-dar.com/" }), 1, categories);
  assert.equal(official.body.listing.websiteUrl, "https://taj-dar.com/");
  assert.match(buildRecord(row({ 0: "الزرقاء" }), 1, categories).problems.join(), /Unknown city/);
  assert.match(buildRecord(row({ 1: "شيء آخر" }), 1, categories).problems.join(), /Unknown category/);
  const a = importKeyFor({ cityAr: "عمّان", nameEn: "A", nameAr: "أ", link: "https://x.test" });
  assert.equal(a, importKeyFor({ cityAr: "عمّان", nameEn: "A", nameAr: "أ", link: "https://x.test" }));
  assert.notEqual(a, importKeyFor({ cityAr: "عمّان", nameEn: "B", nameAr: "أ", link: "https://x.test" }));
});
