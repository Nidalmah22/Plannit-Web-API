#!/usr/bin/env node
// scripts/import-managed-businesses.js
// LOCAL-ONLY import of businesses whose owners gave PLANNIT permission to list them,
// as ADMIN_MANAGED businesses (no user account, contact-directly listings, no bookings).
//
//   node scripts/import-managed-businesses.js <leads.csv>                    (dry run: report only)
//   node scripts/import-managed-businesses.js <leads.csv> --report out.json  (dry run + JSON report)
//   node scripts/import-managed-businesses.js <leads.csv> --apply            (writes, in one transaction)
//   Options: --admin-email <email>  the admin recording the permission (default: the only ADMIN)
//
// What it does with each CSV row (and nothing else):
// - Uses only the row's own information: no invented descriptions, prices, capacities,
//   photos, addresses or phone numbers; third-party ratings are dropped entirely.
// - Owner's permission: IN_PERSON on 2026-12-23, recorded by the admin (no written or
//   signed document is claimed).
// - Pricing is "price on request" (CUSTOM_QUOTE); prices/capacities mentioned in the
//   source notes stay in the internal admin notes only.
// - Missing/invalid phones and unconfirmed services become review flags: such listings
//   are saved as DRAFT; clean ones go to the normal admin review queue (PENDING).
//   Nothing is approved or made public by this script.
// - Every record is checked with the same validation as POST /api/admin/businesses.
// - Rows already imported (same importKey) are skipped, so a re-run never duplicates.
// - Dry run (default) performs no writes at all.
// - Runs only against a database on this machine and never with NODE_ENV=production.
// - Prints no secrets.

require("dotenv").config({ quiet: true });
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

const CONSENT = {
  method: "IN_PERSON",
  date: "2026-12-23",
  note:
    "The owner gave permission in person (face to face) to the PLANNIT admin to list this business; " +
    "confirmed by the PLANNIT admin. No written or signed document is recorded.",
};
const IMPORT_TAG = "leads-2026-12";

const EXPECTED_HEADER = [
  "المدينة",
  "التصنيف المقترح",
  "Business name (EN)",
  "الاسم العربي",
  "الموقع/العنوان المنشور",
  "الهاتف المنشور",
  "التقييم/مؤشر المصدر",
  "المصدر",
  "ملاحظات التحقق",
  "رابط المصدر",
];

const CITY_MAP = { "عمّان": "Amman", "عمان": "Amman", "إربد": "Irbid", "اربد": "Irbid" };
const CITY_NAMES_AR = new Set(Object.keys(CITY_MAP));

const CATEGORY_MAP = {
  "قاعات أفراح": "venues",
  "زينة ومستلزمات حفلات": "decor",
  "ديكور وكوشة": "decor",
  "استوديوهات تصوير": "studios",
  "مصورون وفيديو أعراس": "photography",
  "فساتين زفاف وسهرة": "dresses",
  "DJ وموسيقى": "djs-music",
  "ضيافة وتموين": "catering",
};
const CANDIDATE_MARK = "(مرشح يحتاج تحقق)";

// Notes that say the service itself still needs confirming
const CONFIRM_SERVICE_RE = /تحقق من (باقات|تخصص|النشاط)|تأكيد|غير مؤكد|تأكد من|لم يثبت/;
const CONFIRM_DETAILS_RE = /تحقق من التفاصيل/;

const OFFICIAL_SITE_SOURCE = "موقع رسمي";

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF/LF, optional BOM */
function parseCsv(textIn) {
  const text = textIn.replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (quoted) throw new Error("Unterminated quoted field in the CSV");
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

// ---------------------------------------------------------------------------
// Row -> business
// ---------------------------------------------------------------------------

const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();
const hasLatin = (value) => /[A-Za-z]/.test(value);
const MOBILE_RE = /^07[789]\d{7}$/;
const LANDLINE_RE = /^0[2-6]\d{7}$/;

/** Splits the phone cell into valid Jordanian numbers and the rest (never guesses digits) */
function parsePhones(cell) {
  const raw = clean(cell);
  const parts = raw
    .split("/")
    .map((p) => p.replace(/[\s-]/g, ""))
    .filter((p) => p && p !== "—" && p !== "-");
  const valid = [];
  const invalid = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) continue; // text such as "عبر زر Show Number" is not a number
    (MOBILE_RE.test(part) || LANDLINE_RE.test(part) ? valid : invalid).push(part);
  }
  return { raw, valid, invalid };
}

/** The published address, unless it only names the city or a service area */
function splitLocation(cell) {
  const value = clean(cell);
  if (!value || value === "—") return { location: null, note: null };
  if (CITY_NAMES_AR.has(value) || value.startsWith("يخدم") || /ويخدم/.test(value)) {
    return { location: null, note: `Published location (not a street address): ${value}` };
  }
  return { location: value, note: null };
}

function importKeyFor(r) {
  const basis = [r.cityAr, r.nameEn, r.nameAr, r.link].map(clean).join("|");
  return `${IMPORT_TAG}:${crypto.createHash("sha256").update(basis, "utf8").digest("hex").slice(0, 24)}`;
}

function sourceNameFor(source, indicator) {
  const s = clean(source);
  const i = clean(indicator);
  // The "rating/indicator" column holds either a third-party rating (dropped) or the name of
  // the directory the row came from (kept as part of the internal source).
  if (i && !/\d/.test(i) && i !== "الموقع الرسمي" && i !== s) return `${s} (${i})`.slice(0, 120);
  return s.slice(0, 120);
}

function buildRecord(cells, index, categoriesBySlug) {
  const r = {
    cityAr: clean(cells[0]),
    categoryAr: clean(cells[1]),
    nameEn: clean(cells[2]),
    nameAr: clean(cells[3]),
    address: cells[4],
    phone: cells[5],
    indicator: cells[6],
    source: clean(cells[7]),
    notes: clean(cells[8]),
    link: clean(cells[9]),
  };
  const problems = [];
  const city = CITY_MAP[r.cityAr] || null;
  if (!city) problems.push(`Unknown city "${r.cityAr}"`);

  const candidate = r.categoryAr.includes(CANDIDATE_MARK);
  const categoryLabel = clean(r.categoryAr.replace(CANDIDATE_MARK, ""));
  const categorySlug = CATEGORY_MAP[categoryLabel] || null;
  const category = categorySlug ? categoriesBySlug.get(categorySlug) : null;
  if (!categorySlug) problems.push(`Unknown category "${r.categoryAr}"`);
  else if (!category || !category.isActive) problems.push(`Category "${categorySlug}" is missing or inactive`);

  const phones = parsePhones(r.phone);
  const loc = splitLocation(r.address);

  const flags = [];
  if (phones.valid.length === 0) flags.push(phones.invalid.length ? "INVALID_PHONE" : "NO_PHONE");
  if (candidate || CONFIRM_SERVICE_RE.test(r.notes)) flags.push("CONFIRM_SERVICE");
  if (CONFIRM_DETAILS_RE.test(r.notes)) flags.push("CONFIRM_DETAILS");

  const titleEn = hasLatin(r.nameEn) ? r.nameEn : null;
  const titleAr = r.nameAr || null;
  const businessName = titleEn || titleAr;
  const websiteUrl = r.source === OFFICIAL_SITE_SOURCE && /^https:\/\//.test(r.link) ? r.link : null;

  const noteLines = [`Imported from the provider leads sheet (${IMPORT_TAG}), row ${index}.`];
  noteLines.push(`Category in the sheet: ${r.categoryAr}`);
  if (r.notes) noteLines.push(`Source notes (unverified, internal only): ${r.notes}`);
  if (loc.note) noteLines.push(loc.note);
  if (phones.valid.length > 1) noteLines.push(`Other published phone(s): ${phones.valid.slice(1).join(" / ")}`);
  if (phones.invalid.length) noteLines.push(`Published phone that is not a valid Jordanian number: ${phones.invalid.join(" / ")}`);
  if (phones.valid.length === 0 && !phones.invalid.length && phones.raw && phones.raw !== "—") {
    noteLines.push(`Phone column: ${phones.raw}`);
  }
  if (r.nameEn && !titleEn) noteLines.push(`English name column contained no English name: ${r.nameEn}`);

  const body = {
    businessName,
    city,
    phone: phones.valid[0] || null,
    address: loc.location,
    sourceName: r.source ? sourceNameFor(r.source, r.indicator) : null,
    sourceUrl: /^https:\/\//.test(r.link) ? r.link : null,
    adminNotes: noteLines.join("\n"),
    adminFlags: flags,
    consent: { ...CONSENT },
    listing: {
      categoryId: category?.id,
      city,
      titleEn,
      titleAr,
      locationAr: loc.location,
      contactPhone: phones.valid[0] || null,
      websiteUrl,
      pricingType: "CUSTOM_QUOTE",
    },
  };

  return { index, r, city, categorySlug, category, flags, phones, loc, body, importKey: importKeyFor(r), problems };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { csv: null, apply: false, adminEmail: null, report: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--apply") args.apply = true;
    else if (a === "--admin-email") args.adminEmail = argv[++i];
    else if (a === "--report") args.report = argv[++i];
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}`);
    else if (!args.csv) args.csv = a;
    else throw new Error(`Unexpected argument ${a}`);
  }
  if (!args.csv) throw new Error("Usage: node scripts/import-managed-businesses.js <leads.csv> [--admin-email e] [--report out.json] [--apply]");
  return args;
}

function databaseHost() {
  try {
    return new URL(process.env.DATABASE_URL || "").hostname.toLowerCase();
  } catch {
    return "";
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to run with NODE_ENV=production");
  if (!LOCAL_HOSTS.has(databaseHost())) throw new Error("Refusing to run: the database is not on this machine");

  const rows = parseCsv(fs.readFileSync(path.resolve(args.csv), "utf8"));
  const header = rows.shift().map(clean);
  if (header.length !== EXPECTED_HEADER.length || header.some((h, i) => h !== EXPECTED_HEADER[i])) {
    throw new Error(`Unexpected CSV header: ${header.join(" | ")}`);
  }
  rows.forEach((cells, i) => {
    if (cells.length !== EXPECTED_HEADER.length) throw new Error(`Row ${i + 1} has ${cells.length} columns, expected ${EXPECTED_HEADER.length}`);
  });

  const { prisma } = require("../lib/prisma");
  const { createBusinessSchema } = require("../validators/adminBusinesses.validators");
  const { findMissingForManaged } = require("../services/listingRules");
  const { createManagedBusiness } = require("../services/adminBusinesses.service");

  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", isBlocked: false, ...(args.adminEmail ? { email: args.adminEmail.toLowerCase() } : {}) },
      // Same fields as the API's actor (the audit log records the actor's email; it is not printed)
      select: { id: true, name: true, email: true },
    });
    if (admins.length !== 1) {
      throw new Error(args.adminEmail ? "No active admin with that email" : `Expected exactly one active admin, found ${admins.length}; pass --admin-email`);
    }
    const actor = admins[0];

    const categories = await prisma.category.findMany({ select: { id: true, slug: true, nameEn: true, isActive: true } });
    const categoriesBySlug = new Map(categories.map((c) => [c.slug, c]));

    const records = rows.map((cells, i) => buildRecord(cells, i + 1, categoriesBySlug));

    // Same validation as the admin API, then the review rule decides DRAFT vs PENDING
    const keys = records.map((rec) => rec.importKey);
    if (new Set(keys).size !== keys.length) throw new Error("Two CSV rows produce the same import key");
    const existing = new Set(
      (await prisma.providerProfile.findMany({ where: { importKey: { in: keys } }, select: { importKey: true } })).map((p) => p.importKey)
    );
    const existingNames = await prisma.providerProfile.findMany({ select: { businessName: true } });
    const nameSet = new Set(existingNames.map((p) => p.businessName.trim().toLowerCase()));

    for (const rec of records) {
      const parsed = createBusinessSchema.safeParse(rec.body);
      if (!parsed.success) {
        rec.problems.push(...parsed.error.issues.map((iss) => `${iss.path.join(".")}: ${iss.message}`));
      } else {
        rec.data = parsed.data;
      }
      rec.alreadyImported = existing.has(rec.importKey);
      rec.possibleDuplicate = nameSet.has((rec.body.businessName || "").toLowerCase());
      const missing = findMissingForManaged(
        { ...rec.body.listing, category: rec.category },
        { consentRecordedAt: new Date(), adminFlags: rec.flags }
      );
      rec.missing = missing.map((m) => m.field);
      rec.plannedStatus = rec.problems.length ? "ERROR" : rec.alreadyImported ? "SKIP (already imported)" : missing.length ? "DRAFT" : "PENDING";
    }

    const report = {
      mode: args.apply ? "apply" : "dry-run",
      recordedBy: actor.name,
      consent: CONSENT,
      totals: {
        rows: records.length,
        PENDING: records.filter((r) => r.plannedStatus === "PENDING").length,
        DRAFT: records.filter((r) => r.plannedStatus === "DRAFT").length,
        skipped: records.filter((r) => r.alreadyImported).length,
        errors: records.filter((r) => r.plannedStatus === "ERROR").length,
        possibleDuplicates: records.filter((r) => r.possibleDuplicate).length,
      },
      records: records.map((rec) => ({
        row: rec.index,
        importKey: rec.importKey,
        city: rec.city,
        category: rec.categorySlug,
        businessName: rec.body.businessName,
        titleEn: rec.body.listing.titleEn,
        titleAr: rec.body.listing.titleAr,
        contactPhone: rec.body.listing.contactPhone,
        websiteUrl: rec.body.listing.websiteUrl,
        locationAr: rec.body.listing.locationAr,
        pricingType: "CUSTOM_QUOTE",
        flags: rec.flags,
        plannedStatus: rec.plannedStatus,
        blockers: rec.missing,
        sourceName: rec.body.sourceName,
        sourceUrl: rec.body.sourceUrl,
        adminNotes: rec.body.adminNotes,
        possibleDuplicate: rec.possibleDuplicate,
        problems: rec.problems,
      })),
    };

    if (args.report) fs.writeFileSync(path.resolve(args.report), JSON.stringify(report, null, 2), "utf8");

    console.log(`Mode: ${report.mode}   Recorded by: ${actor.name}   Permission: ${CONSENT.method} ${CONSENT.date}`);
    for (const rec of report.records) {
      console.log(
        [String(rec.row).padStart(2), rec.city, rec.category, rec.businessName, rec.contactPhone || "-", rec.plannedStatus, rec.flags.join("+") || "-", rec.problems.join("; ")]
          .join(" | ")
      );
    }
    console.log("Totals:", JSON.stringify(report.totals));

    if (!args.apply) {
      console.log("Dry run only: nothing was written.");
      return;
    }
    if (report.totals.errors > 0) throw new Error("Refusing to apply: some rows have errors");

    const toCreate = records.filter((rec) => !rec.alreadyImported);
    await prisma.$transaction(
      async (tx) => {
        for (const rec of toCreate) {
          await createManagedBusiness(tx, actor, rec.data, { listingStatus: rec.plannedStatus, importKey: rec.importKey });
        }
      },
      { timeout: 120000 }
    );
    console.log(`Applied: ${toCreate.length} businesses created (${report.totals.skipped} skipped).`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`import-managed-businesses: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { parseCsv, parsePhones, splitLocation, buildRecord, importKeyFor, CONSENT };
