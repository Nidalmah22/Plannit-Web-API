// tests/admin.businesses.test.js
// Integration tests for admin-managed businesses: businesses listed by an admin with the
// owner's permission, with NO provider account. Covers authorization, validation, the
// database guarantees (no account, consent recorded completely), the directory review
// standard, approval / pause through the existing admin listing endpoints, public visibility,
// booking refusal, isolation from provider routes and the transfer to the real owner.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix, and every business a name under
// the same prefix; all are deleted afterwards (with their listings and audit entries).
// Existing records are never changed. Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PASSWORD = "Business123";
const PREFIX = `business-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
let photographyId;
const acc = {};

async function call(method, path, { body, token } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function register(label, extra = {}) {
  const email = nextEmail(label);
  const res = await call("POST", "/auth/register", { body: { name: `Biz ${label}`, email, password: PASSWORD, ...extra } });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email, name: `Biz ${label}` };
}

const admin = (method, path, body) => call(method, `/admin${path}`, { token: acc.admin.token, body });
const day = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const today = () => new Date().toISOString().slice(0, 10);

function businessBody(label, { listing = {}, ...extra } = {}) {
  return {
    businessName: `${PREFIX} ${label}`,
    city: "Irbid",
    phone: "0791234567",
    address: "شارع الاختبار",
    sourceName: "Test directory",
    sourceUrl: "https://directory.example.test/biz",
    adminNotes: "Internal test note",
    consent: { method: "IN_PERSON", date: today(), note: "Permission given in person; no written document." },
    listing: {
      categoryId: venuesId,
      titleEn: `${PREFIX} ${label} Hall`,
      titleAr: "قاعة اختبار",
      city: "Irbid",
      locationAr: "شارع الاختبار",
      pricingType: "CUSTOM_QUOTE",
      contactPhone: "0791234567",
      websiteUrl: "https://hall.example.test/",
      ...listing,
    },
    ...extra,
  };
}

async function createBusiness(label, options) {
  const res = await admin("POST", "/businesses", businessBody(label, options));
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.business;
}

async function approvedBusiness(label, options) {
  const business = await createBusiness(label, options);
  const listing = business.listings[0];
  const submitted = await admin("POST", `/businesses/${business.id}/listings/${listing.id}/submit`, {
    expectedUpdatedAt: listing.updatedAt,
  });
  assert.equal(submitted.status, 200, JSON.stringify(submitted.json));
  const pending = submitted.json.data.business.listings[0];
  const approved = await admin("POST", `/listings/${listing.id}/approve`, { expectedUpdatedAt: pending.updatedAt });
  assert.equal(approved.status, 200, JSON.stringify(approved.json));
  return { business: submitted.json.data.business, listingId: listing.id, listing: approved.json.data.listing };
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const [venues, photography] = await Promise.all([
    prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } }),
    prisma.category.findFirst({ where: { slug: "photography", isActive: true }, select: { id: true } }),
  ]);
  assert.ok(venues && photography, "seeded categories are required (npm run db:seed)");
  venuesId = venues.id;
  photographyId = photography.id;

  acc.admin = await register("admin");
  await prisma.user.update({ where: { id: acc.admin.id }, data: { role: "ADMIN" } });
  acc.customer = await register("customer");
  acc.provider = await register("provider", { accountType: "provider", businessName: `${PREFIX} Provider Co` });
});

after(async () => {
  const profiles = await prisma.providerProfile.findMany({
    where: { businessName: { startsWith: PREFIX }, managementType: "ADMIN_MANAGED" },
    select: { id: true },
  });
  const profileIds = profiles.map((p) => p.id);
  const userIds = (await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })).map((u) => u.id);
  await prisma.adminAuditLog.deleteMany({
    where: {
      OR: [
        { actorId: { in: userIds } },
        { targetUserId: { in: userIds } },
        { targetName: { startsWith: PREFIX } },
        ...profileIds.map((id) => ({ details: { path: ["providerProfileId"], equals: id } })),
      ],
    },
  });
  // Listings moved to test owners go with the users; the rest go with their business
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.providerProfile.deleteMany({ where: { id: { in: profileIds } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------

test("business endpoints need a token (401) and the ADMIN role (403)", async () => {
  const endpoints = [
    ["GET", "/admin/businesses"],
    ["POST", "/admin/businesses", businessBody("authz")],
    ["GET", "/admin/businesses/abc"],
    ["PATCH", "/admin/businesses/abc", { adminNotes: "x", expectedUpdatedAt: new Date().toISOString() }],
    ["POST", "/admin/businesses/abc/transfer", { providerEmail: "a@b.co", reason: "Not allowed", expectedUpdatedAt: new Date().toISOString() }],
  ];
  for (const [method, path, body] of endpoints) {
    assert.equal((await call(method, path, { body })).status, 401, `anonymous ${method} ${path}`);
    for (const token of [acc.customer.token, acc.provider.token]) {
      assert.equal((await call(method, path, { body, token })).status, 403, `${method} ${path}`);
    }
  }
  assert.equal(await prisma.providerProfile.count({ where: { businessName: `${PREFIX} authz` } }), 0);
});

test("create: no account is created, client-sent ownership/status fields are ignored, audit is written", async () => {
  const usersBefore = await prisma.user.count();
  const body = businessBody("create");
  const res = await admin("POST", "/businesses", {
    ...body,
    userId: acc.provider.id,
    managementType: "OWNER",
    importKey: "client-chosen",
    listing: { ...body.listing, status: "APPROVED", providerProfileId: "someone-else", images: ["https://x.example.test/a.jpg"] },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const business = res.json.data.business;
  assert.equal(await prisma.user.count(), usersBefore, "no user account is created");

  const stored = await prisma.providerProfile.findUnique({ where: { id: business.id } });
  assert.equal(stored.managementType, "ADMIN_MANAGED");
  assert.equal(stored.userId, null);
  assert.equal(stored.importKey, null);
  assert.equal(stored.consentMethod, "IN_PERSON");
  assert.equal(stored.consentRecordedById, acc.admin.id);
  assert.equal(stored.consentRecordedByName, "Biz admin");
  assert.equal(business.consentDate, today());

  const listing = await prisma.listing.findUnique({ where: { id: business.listings[0].id }, include: { images: true } });
  assert.equal(listing.status, "DRAFT");
  assert.equal(listing.providerProfileId, business.id);
  assert.equal(listing.images.length, 0, "no images are taken");
  assert.equal(listing.websiteUrl, "https://hall.example.test/");

  // Directory standard: no description, image or area needed; everything else is there
  assert.deepEqual(business.listings[0].completeness, { readyForReview: true, missing: [] });
  assert.equal(business.listings[0].provider.managementType, "ADMIN_MANAGED");
  assert.equal(business.listings[0].provider.accountName, null);

  const audit = business.auditLog;
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, "BUSINESS_CREATED");
  assert.equal(audit[0].actorName, "Biz admin");
  assert.equal(audit[0].details.providerProfileId, business.id);
});

test("create: validation (consent, city, website, consent date)", async () => {
  const bad = async (body, field) => {
    const res = await admin("POST", "/businesses", body);
    assert.equal(res.status, 400, `${field}: ${JSON.stringify(res.json)}`);
  };
  const body = businessBody("invalid");
  const { consent, ...noConsent } = body;
  await bad(noConsent, "consent required");
  await bad({ ...body, consent: { ...consent, method: "SIGNED_CONTRACT" } }, "consent method");
  await bad({ ...body, consent: { ...consent, date: day(3) } }, "future consent date");
  await bad({ ...body, consent: { ...consent, date: "2026-02-30" } }, "impossible consent date");
  await bad({ ...body, city: "Zarqa" }, "business city");
  await bad({ ...body, listing: { ...body.listing, city: "Aqaba" } }, "listing city");
  await bad({ ...body, listing: { ...body.listing, websiteUrl: "http://insecure.example.test" } }, "website must be https");
  await bad({ ...body, listing: { ...body.listing, titleEn: null, titleAr: null } }, "a name is required");
  await bad({ ...body, adminFlags: ["MADE_UP_FLAG"] }, "unknown flag");
  assert.equal(await prisma.providerProfile.count({ where: { businessName: `${PREFIX} invalid` } }), 0);
});

test("database guarantees: managed has no account, owner has one, consent is all-or-nothing", async () => {
  await assert.rejects(
    prisma.providerProfile.create({ data: { businessName: `${PREFIX} no-account-owner`, managementType: "OWNER" } }),
    "an OWNER profile needs an account"
  );
  await assert.rejects(
    prisma.providerProfile.create({
      data: { businessName: `${PREFIX} managed-with-account`, managementType: "ADMIN_MANAGED", userId: acc.customer.id },
    }),
    "an ADMIN_MANAGED profile cannot have an account"
  );
  await assert.rejects(
    prisma.providerProfile.create({
      data: { businessName: `${PREFIX} half-consent`, managementType: "ADMIN_MANAGED", consentMethod: "IN_PERSON" },
    }),
    "consent must be complete"
  );
  // Existing provider profiles are all OWNER with an account
  assert.equal(await prisma.providerProfile.count({ where: { managementType: "OWNER", userId: null } }), 0);
});

test("review flags and consent block review; resolving flags (with a version check) allows it", async () => {
  const business = await createBusiness("flagged", { adminFlags: ["CONFIRM_SERVICE"] });
  const listing = business.listings[0];
  assert.deepEqual(listing.completeness.missing, ["adminFlags"]);

  const submit = await admin("POST", `/businesses/${business.id}/listings/${listing.id}/submit`, {
    expectedUpdatedAt: listing.updatedAt,
  });
  assert.equal(submit.status, 400);
  assert.ok(submit.json.error.details.some((d) => d.field === "adminFlags"));

  // Stale version: refused, nothing changes
  const stale = await admin("PATCH", `/businesses/${business.id}`, {
    adminFlags: [],
    expectedUpdatedAt: new Date(Date.parse(business.updatedAt) - 1000).toISOString(),
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.error.details.stale, true);

  const resolved = await admin("PATCH", `/businesses/${business.id}`, { adminFlags: [], expectedUpdatedAt: business.updatedAt });
  assert.equal(resolved.status, 200, JSON.stringify(resolved.json));
  const after = resolved.json.data.business;
  assert.deepEqual(after.adminFlags, []);
  assert.equal(after.auditLog[0].action, "BUSINESS_UPDATED");
  assert.deepEqual(after.auditLog[0].details.flagsBefore, ["CONFIRM_SERVICE"]);

  const ok = await admin("POST", `/businesses/${business.id}/listings/${listing.id}/submit`, {
    expectedUpdatedAt: after.listings[0].updatedAt,
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.data.business.listings[0].status, "PENDING");

  // A flag added while pending blocks approval through the normal admin endpoint
  const flagged = await admin("PATCH", `/businesses/${business.id}`, {
    adminFlags: ["CONFIRM_DETAILS"],
    expectedUpdatedAt: ok.json.data.business.updatedAt,
  });
  const pending = flagged.json.data.business.listings[0];
  const approve = await admin("POST", `/listings/${listing.id}/approve`, { expectedUpdatedAt: pending.updatedAt });
  assert.equal(approve.status, 409);
  assert.deepEqual(approve.json.error.details.missing, ["adminFlags"]);
  assert.equal((await prisma.listing.findUnique({ where: { id: listing.id } })).status, "PENDING");
});

test("a listing without any contact method cannot go to review", async () => {
  const business = await createBusiness("no-phone", { phone: null, listing: { contactPhone: null }, adminFlags: ["NO_PHONE"] });
  assert.deepEqual(business.listings[0].completeness.missing.sort(), ["adminFlags", "contact"]);
});

test("approved managed listing is public, filterable by city and category, not bookable, without internal data", async () => {
  const { listingId } = await approvedBusiness("public");

  const search = await call("GET", `/listings?city=Irbid&category=venues&limit=50`);
  assert.equal(search.status, 200);
  const card = search.json.data.listings.find((l) => l.id === listingId);
  assert.ok(card, "listed in Irbid + venues");
  assert.equal(card.bookable, false);
  assert.equal(card.providerName, `${PREFIX} public`);
  const amman = await call("GET", `/listings?city=Amman&limit=50`);
  assert.ok(!amman.json.data.listings.some((l) => l.id === listingId), "not in Amman");
  const photo = await call("GET", `/listings?category=photography&limit=50`);
  assert.ok(!photo.json.data.listings.some((l) => l.id === listingId), "not in photography");

  const detail = await call("GET", `/listings/${listingId}`);
  assert.equal(detail.status, 200);
  const l = detail.json.data.listing;
  assert.equal(l.bookable, false);
  assert.equal(l.websiteUrl, "https://hall.example.test/");
  assert.equal(l.contactPhone, "0791234567");
  assert.deepEqual(l.images, []);
  assert.equal(l.descriptionEn, null);
  const raw = JSON.stringify(detail.json);
  for (const secret of ["adminNotes", "Internal test note", "sourceUrl", "directory.example.test", "consent", "adminFlags", "importKey", "managementType"]) {
    assert.ok(!raw.includes(secret), `public detail must not contain ${secret}`);
  }
});

test("bookings are refused for managed listings (contact directly); nothing is created", async () => {
  const { listingId } = await approvedBusiness("no-booking");
  const bookingsBefore = await prisma.bookingRequest.count();
  const notificationsBefore = await prisma.notification.count();
  const res = await call("POST", "/bookings", {
    token: acc.customer.token,
    body: { listingId, eventDate: day(30), guestCount: 50, message: "We would like to book your hall." },
  });
  assert.equal(res.status, 409, JSON.stringify(res.json));
  assert.equal(res.json.error.details.contactDirectly, true);
  assert.equal(await prisma.bookingRequest.count(), bookingsBefore);
  assert.equal(await prisma.notification.count(), notificationsBefore);
});

test("pause / resume through the existing admin endpoint hides and shows the listing", async () => {
  const { listingId, listing } = await approvedBusiness("pause");
  const paused = await admin("PATCH", `/listings/${listingId}/availability`, { isAvailable: false, expectedUpdatedAt: listing.updatedAt });
  assert.equal(paused.status, 200);
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 404);
  const resumed = await admin("PATCH", `/listings/${listingId}/availability`, {
    isAvailable: true,
    expectedUpdatedAt: paused.json.data.listing.updatedAt,
  });
  assert.equal(resumed.status, 200);
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 200);
});

test("editing an approved listing sends it back to review; a listing in review must stay complete", async () => {
  const { business, listingId } = await approvedBusiness("edit");
  const current = (await admin("GET", `/businesses/${business.id}`)).json.data.business.listings[0];
  assert.equal(current.status, "APPROVED");

  const edited = await admin("PATCH", `/businesses/${business.id}/listings/${listingId}`, {
    titleEn: `${PREFIX} edit Hall Renamed`,
    categoryId: photographyId,
    expectedUpdatedAt: current.updatedAt,
  });
  assert.equal(edited.status, 200, JSON.stringify(edited.json));
  const after = edited.json.data.business.listings[0];
  assert.equal(after.status, "PENDING");
  assert.equal(after.category.slug, "photography");
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 404, "hidden until approved again");

  const removeContact = await admin("PATCH", `/businesses/${business.id}/listings/${listingId}`, {
    contactPhone: null,
    expectedUpdatedAt: after.updatedAt,
  });
  assert.equal(removeContact.status, 400);
  assert.equal((await prisma.listing.findUnique({ where: { id: listingId } })).contactPhone, "0791234567", "unchanged");

  const wrongCity = await admin("PATCH", `/businesses/${business.id}/listings/${listingId}`, {
    city: "Zarqa",
    expectedUpdatedAt: after.updatedAt,
  });
  assert.equal(wrongCity.status, 400);
});

test("managed businesses are invisible to provider routes and to the admin providers pages", async () => {
  const business = await createBusiness("isolated");
  const listingId = business.listings[0].id;
  for (const [method, path, body] of [
    ["GET", `/provider/listings/${listingId}`],
    ["PATCH", `/provider/listings/${listingId}`, { titleEn: "Hijacked" }],
    ["POST", `/provider/listings/${listingId}/submit`],
    ["DELETE", `/provider/listings/${listingId}`],
  ]) {
    assert.equal((await call(method, path, { token: acc.provider.token, body })).status, 404, `${method} ${path}`);
  }
  assert.ok(await prisma.listing.findUnique({ where: { id: listingId } }), "still there");

  const providers = await admin("GET", `/providers?q=${encodeURIComponent(PREFIX)}&limit=100`);
  assert.ok(!providers.json.data.providers.some((p) => p.id === business.id));
  assert.equal((await admin("GET", `/providers/${business.id}`)).status, 404);

  const listed = await admin("GET", `/businesses?q=${encodeURIComponent(`${PREFIX} isolated`)}`);
  assert.equal(listed.status, 200);
  assert.equal(listed.json.data.businesses.length, 1);
  assert.equal(listed.json.data.businesses[0].listings[0].id, listingId);
  const listings = await admin("GET", `/listings?status=ALL&q=${encodeURIComponent(`${PREFIX} isolated`)}`);
  assert.equal(listings.json.data.listings[0].provider.managementType, "ADMIN_MANAGED");
});

test("consent can be re-recorded and is audited", async () => {
  const business = await createBusiness("consent");
  const res = await admin("POST", `/businesses/${business.id}/consent`, {
    method: "PHONE",
    date: today(),
    note: "Confirmed again by phone.",
    expectedUpdatedAt: business.updatedAt,
  });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.business.consentMethod, "PHONE");
  assert.equal(res.json.data.business.auditLog[0].action, "BUSINESS_CONSENT_RECORDED");
});

test("transfer to the real owner's provider account: checks, moves listings, enables bookings", async () => {
  const { business, listingId } = await approvedBusiness("transfer");
  const fresh = (await admin("GET", `/businesses/${business.id}`)).json.data.business;
  const transfer = (body) =>
    admin("POST", `/businesses/${business.id}/transfer`, { reason: "Owner registered and verified by phone", expectedUpdatedAt: fresh.updatedAt, ...body });

  assert.equal((await transfer({ providerEmail: `nobody-${PREFIX}@example.test` })).status, 404);
  const notProvider = await transfer({ providerEmail: acc.customer.email });
  assert.equal(notProvider.status, 409);
  assert.equal(notProvider.json.error.details.notProvider, true);

  const owner = await register("owner", { accountType: "provider", businessName: `${PREFIX} Owner Co` });
  await prisma.user.update({ where: { id: owner.id }, data: { isBlocked: true, blockedAt: new Date() } });
  assert.equal((await transfer({ providerEmail: owner.email })).json.error.details.blocked, true);
  await prisma.user.update({ where: { id: owner.id }, data: { isBlocked: false, blockedAt: null } });
  assert.equal((await prisma.listing.findUnique({ where: { id: listingId } })).providerProfileId, business.id, "not moved yet");

  const done = await transfer({ providerEmail: owner.email.toUpperCase() });
  assert.equal(done.status, 200, JSON.stringify(done.json));
  const claimed = done.json.data.business;
  assert.equal(claimed.isClaimed, true);
  assert.equal(claimed.listings.length, 0);
  assert.equal(claimed.auditLog[0].action, "BUSINESS_TRANSFERRED");

  const ownerProfile = await prisma.providerProfile.findUnique({ where: { userId: owner.id } });
  const moved = await prisma.listing.findUnique({ where: { id: listingId } });
  assert.equal(moved.providerProfileId, ownerProfile.id);
  assert.equal(moved.status, "APPROVED");
  const ownerAudit = await prisma.adminAuditLog.findFirst({ where: { targetUserId: owner.id, action: "BUSINESS_TRANSFERRED" } });
  assert.ok(ownerAudit);

  // The owner now sees and manages it; customers can book and the owner is notified
  assert.equal((await call("GET", `/provider/listings/${listingId}`, { token: owner.token })).status, 200);
  assert.equal((await call("GET", `/listings/${listingId}`)).json.data.listing.bookable, true);
  const booking = await call("POST", "/bookings", {
    token: acc.customer.token,
    body: { listingId, eventDate: day(40), guestCount: 40, message: "Booking after the transfer." },
  });
  assert.equal(booking.status, 201, JSON.stringify(booking.json));
  assert.equal(await prisma.notification.count({ where: { recipientId: owner.id, type: "BOOKING_REQUESTED" } }), 1);

  // The transferred business is read-only
  const again = await admin("PATCH", `/businesses/${business.id}`, { adminNotes: "late edit", expectedUpdatedAt: claimed.updatedAt });
  assert.equal(again.status, 409);
  assert.equal(again.json.error.details.claimed, true);
});

test("list filters and counts", async () => {
  await createBusiness("list-amman", { city: "Amman", listing: { city: "Amman", categoryId: photographyId } });
  const res = await admin("GET", `/businesses?q=${encodeURIComponent(`${PREFIX} list-amman`)}&city=Amman&categoryId=${photographyId}&status=DRAFT&flagged=false`);
  assert.equal(res.status, 200);
  assert.equal(res.json.data.businesses.length, 1);
  assert.ok(res.json.meta.counts.ALL >= 1);
  assert.equal((await admin("GET", "/businesses?city=Zarqa")).status, 400);
  assert.equal((await admin("GET", "/businesses?flagged=maybe")).status, 400);
});
