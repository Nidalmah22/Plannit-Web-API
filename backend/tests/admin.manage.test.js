// tests/admin.manage.test.js
// Integration tests for platform administration (Phase P5): overview statistics, users,
// providers, listing search / pause, read-only bookings and category activation.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards (their
// listings, bookings and notifications go with them by cascade). Category tests only use
// temporary categories created here (slug prefix), deleted at the end. Existing records
// (e.g. Royal Hall, seeded categories) are only read, never changed.
// Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PASSWORD = "Manage123";
const PREFIX = `adminmanage-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
const acc = {};
const listings = {};
const cats = {};

const day = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
let dayOffset = 10;

async function call(method, path, { body, token } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function register(label, extra = {}) {
  const email = nextEmail(label);
  const res = await call("POST", "/auth/register", {
    body: { name: `Manage ${label}`, email, password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email };
}

async function makeListing(token, overrides, status) {
  const res = await call("POST", "/provider/listings", {
    token,
    body: {
      categoryId: venuesId,
      titleEn: "Manage Hall",
      titleAr: "قاعة الإدارة",
      descriptionEn: "A hall used by the admin management tests.",
      descriptionAr: "قاعة تستخدمها اختبارات الإدارة.",
      city: "Irbid",
      area: "Manage Test Area",
      locationEn: "1 Test St",
      locationAr: "شارع الاختبار 1",
      pricingType: "FIXED",
      priceAmount: "1000",
      capacity: 100,
      contactPhone: "+962 7 9000 0000",
      images: ["https://images.example.test/manage.jpg"],
      ...overrides,
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const { id } = res.json.data.listing;
  // Status set directly on this test's own listing
  if (status) await prisma.listing.update({ where: { id }, data: { status } });
  return id;
}

const admin = (method, path, body) => call(method, `/admin${path}`, { token: acc.admin.token, body });
const noSecrets = (json) => {
  const raw = JSON.stringify(json);
  assert.ok(!raw.includes("passwordHash"), "no password hash");
  assert.ok(!raw.includes("tokenVersion"), "no token version");
  assert.ok(!/\$2[aby]\$/.test(raw), "no bcrypt hash");
};

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const venues = await prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } });
  assert.ok(venues, "seeded categories are required (npm run db:seed)");
  venuesId = venues.id;

  acc.customer = await register("customer");
  acc.customer2 = await register("customer-two");
  acc.provider = await register("provider", { accountType: "provider", businessName: "Manage Biz Alpha" });
  acc.provider2 = await register("provider-two", { accountType: "provider", businessName: "Manage Biz Beta" });
  acc.admin = await register("admin");
  await prisma.user.update({ where: { id: acc.admin.id }, data: { role: "ADMIN" } });
  acc.providerProfileId = (await prisma.providerProfile.findUnique({ where: { userId: acc.provider.id } })).id;
  acc.provider2ProfileId = (await prisma.providerProfile.findUnique({ where: { userId: acc.provider2.id } })).id;

  const p = acc.provider.token;
  listings.approved = await makeListing(p, { titleEn: `${PREFIX} Approved Hall` }, "APPROVED");
  listings.pending = await makeListing(p, { titleEn: `${PREFIX} Pending Hall` }, "PENDING");
  listings.draft = await makeListing(p, { titleEn: `${PREFIX} Draft Hall` });
  listings.other = await makeListing(acc.provider2.token, { titleEn: `${PREFIX} Beta Hall`, city: "Aqaba" }, "APPROVED");

  // Temporary categories (only these are ever activated / deactivated by the tests)
  for (const key of ["empty", "withApproved", "withPending", "withBooking"]) {
    cats[key] = (
      await prisma.category.create({
        data: { slug: `${PREFIX}-${key}`.toLowerCase(), nameEn: `Temp ${key}`, nameAr: `مؤقت ${key}`, sortOrder: 999 },
      })
    ).id;
  }
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX.toLowerCase() } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

const ENDPOINTS = [
  ["GET", "/admin/overview"],
  ["GET", "/admin/users"],
  ["GET", "/admin/users/cabc123"],
  ["GET", "/admin/providers"],
  ["GET", "/admin/providers/cabc123"],
  ["GET", "/admin/bookings"],
  ["GET", "/admin/bookings/cabc123"],
  ["GET", "/admin/categories"],
  ["GET", "/admin/categories/cabc123"],
  ["PATCH", "/admin/categories/cabc123", { isActive: true }],
  ["GET", "/admin/listings?status=ALL"],
  ["PATCH", "/admin/listings/cabc123/availability", { isAvailable: false, expectedUpdatedAt: new Date().toISOString() }],
];

test("every new admin endpoint needs a token (401) and the ADMIN role (403)", async () => {
  for (const [method, path, body] of ENDPOINTS) {
    assert.equal((await call(method, path, { body })).status, 401, `anonymous ${method} ${path}`);
    for (const who of ["customer", "provider"]) {
      const res = await call(method, path, { body, token: acc[who].token });
      assert.equal(res.status, 403, `${who} ${method} ${path}`);
    }
  }
});

test("a role sent by the client is ignored", async () => {
  const res = await call("GET", "/admin/overview?role=ADMIN", { token: acc.customer.token });
  assert.equal(res.status, 403);
});

test("admins cannot change bookings: there are no admin booking write routes", async () => {
  const booking = await call("POST", "/bookings", {
    token: acc.customer.token,
    body: { listingId: listings.approved, eventDate: day(++dayOffset), guestCount: 10, message: "Read-only check" },
  });
  assert.equal(booking.status, 201);
  const id = booking.json.data.booking.id;
  for (const [method, path] of [
    ["POST", `/admin/bookings/${id}/accept`],
    ["POST", `/admin/bookings/${id}/decline`],
    ["POST", `/admin/bookings/${id}/cancel`],
    ["PATCH", `/admin/bookings/${id}`],
    ["DELETE", `/admin/bookings/${id}`],
  ]) {
    assert.equal((await admin(method, path.replace("/admin", ""), {})).status, 404, `${method} ${path}`);
  }
  // The admin's own customer/provider booking routes are role-guarded too
  assert.equal((await call("POST", `/provider/bookings/${id}/accept`, { token: acc.admin.token, body: {} })).status, 403);
  assert.equal((await prisma.bookingRequest.findUnique({ where: { id } })).status, "PENDING");
});

test("no account deletion or PATCH account routes exist (blocking and roles use their own POST routes)", async () => {
  for (const [method, path] of [
    ["PATCH", `/users/${acc.customer.id}`],
    ["PATCH", `/users/${acc.admin.id}/role`],
    ["DELETE", `/users/${acc.customer.id}`],
    ["DELETE", `/providers/${acc.providerProfileId}`],
    ["DELETE", `/categories/${cats.empty}`],
    ["POST", "/categories"],
  ]) {
    assert.equal((await admin(method, path, { role: "CUSTOMER" })).status, 404, `${method} ${path}`);
  }
  assert.equal((await prisma.user.findUnique({ where: { id: acc.admin.id } })).role, "ADMIN");
});

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

test("overview statistics equal the database counts", async () => {
  const res = await admin("GET", "/overview");
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const o = res.json.data.overview;
  noSecrets(res.json);

  const [users, customers, providers, admins, approved, pending, bookingsTotal, active, inactive] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.user.count({ where: { role: "PROVIDER" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.listing.count({ where: { status: "APPROVED" } }),
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.bookingRequest.count(),
    prisma.category.count({ where: { isActive: true } }),
    prisma.category.count({ where: { isActive: false } }),
  ]);
  assert.equal(o.users.total, users);
  assert.equal(o.users.CUSTOMER, customers);
  assert.equal(o.users.PROVIDER, providers);
  assert.equal(o.users.ADMIN, admins);
  assert.ok(o.users.newLast7Days >= 5);
  assert.equal(o.listings.APPROVED, approved);
  assert.equal(o.listings.PENDING, pending);
  assert.equal(o.listings.total, await prisma.listing.count());
  assert.equal(o.bookings.total, bookingsTotal);
  assert.equal(o.categories.active, active);
  assert.equal(o.categories.inactive, inactive);
  assert.ok(o.recentUsers.length > 0 && o.recentUsers.length <= 6);
  assert.ok(o.recentUsers.some((u) => u.email.startsWith(PREFIX)), "recent registrations include new users");
  const times = o.recentUsers.map((u) => Date.parse(u.createdAt));
  assert.deepEqual(times, [...times].sort((a, b) => b - a), "newest first");
  assert.ok(Array.isArray(o.recentBookings));
});

// ---------------------------------------------------------------------------
// Users and providers
// ---------------------------------------------------------------------------

test("users: search, role filter, pagination, no secrets", async () => {
  const all = await admin("GET", `/users?q=${encodeURIComponent(PREFIX)}&limit=2`);
  assert.equal(all.status, 200);
  assert.equal(all.json.meta.total, 5);
  assert.equal(all.json.meta.totalPages, 3);
  assert.equal(all.json.data.users.length, 2);
  assert.deepEqual(
    { c: all.json.meta.counts.CUSTOMER, p: all.json.meta.counts.PROVIDER, a: all.json.meta.counts.ADMIN },
    { c: 2, p: 2, a: 1 }
  );
  noSecrets(all.json);

  const page3 = await admin("GET", `/users?q=${encodeURIComponent(PREFIX)}&limit=2&page=3`);
  assert.equal(page3.json.data.users.length, 1);

  const providers = await admin("GET", `/users?q=${encodeURIComponent(PREFIX)}&role=PROVIDER`);
  assert.equal(providers.json.data.users.length, 2);
  assert.ok(providers.json.data.users.every((u) => u.role === "PROVIDER" && u.providerProfile?.businessName));

  const byName = await admin("GET", `/users?q=${encodeURIComponent("Manage customer-two")}`);
  assert.ok(byName.json.data.users.some((u) => u.id === acc.customer2.id));

  for (const qs of ["?role=SUPERUSER", "?limit=101", "?page=0", `?q=${"x".repeat(101)}`]) {
    assert.equal((await admin("GET", `/users${qs}`)).status, 400, qs);
  }
});

test("user details: account info, counts, 404 for unknown", async () => {
  const res = await admin("GET", `/users/${acc.provider.id}`);
  assert.equal(res.status, 200);
  const u = res.json.data.user;
  noSecrets(res.json);
  assert.equal(u.email, acc.provider.email);
  assert.equal(u.role, "PROVIDER");
  assert.ok(u.createdAt);
  assert.equal(u.provider.businessName, "Manage Biz Alpha");
  assert.equal(u.provider.listings.APPROVED, 1);
  assert.equal(u.provider.listings.PENDING, 1);
  assert.equal(u.provider.listings.DRAFT, 1);

  const customer = await admin("GET", `/users/${acc.customer.id}`);
  assert.equal(customer.json.data.user.provider, null);
  assert.ok(customer.json.data.user.bookingsSent.total >= 1);

  assert.equal((await admin("GET", "/users/cmissing0000000")).status, 404);
  assert.equal((await admin("GET", "/users/bad%20id!")).status, 400);
});

test("providers: list with listing counts, search, and details with listings", async () => {
  const res = await admin("GET", `/providers?q=${encodeURIComponent("Manage Biz")}`);
  assert.equal(res.status, 200);
  noSecrets(res.json);
  const alpha = res.json.data.providers.find((p) => p.id === acc.providerProfileId);
  assert.ok(alpha);
  assert.equal(alpha.listings.total, 3);
  assert.equal(alpha.listings.APPROVED, 1);
  assert.equal(alpha.user.email, acc.provider.email);

  const byEmail = await admin("GET", `/providers?q=${encodeURIComponent(acc.provider2.email)}`);
  assert.deepEqual(byEmail.json.data.providers.map((p) => p.id), [acc.provider2ProfileId]);

  const detail = await admin("GET", `/providers/${acc.providerProfileId}`);
  assert.equal(detail.status, 200);
  const d = detail.json.data.provider;
  assert.equal(d.listings.length, 3);
  assert.equal(d.listingCounts.total, 3);
  assert.ok(d.listings.every((l) => l.category && typeof l.bookingsCount === "number"));
  assert.equal((await admin("GET", "/providers/cmissing0000000")).status, 404);
});

// ---------------------------------------------------------------------------
// Listings: browse all, filters, pause / resume
// ---------------------------------------------------------------------------

test("listings: the review queue default is unchanged", async () => {
  const res = await admin("GET", "/listings");
  assert.equal(res.status, 200);
  assert.ok(res.json.data.listings.every((l) => l.status === "PENDING"));
  assert.equal((await admin("GET", "/listings?status=WHATEVER")).status, 400);
});

test("listings: ALL with search, category, city and provider filters", async () => {
  const q = encodeURIComponent(PREFIX);
  const all = await admin("GET", `/listings?status=ALL&q=${q}`);
  assert.equal(all.status, 200);
  assert.equal(all.json.meta.total, 4);
  assert.deepEqual(
    { ...all.json.meta.counts },
    { DRAFT: 1, PENDING: 1, APPROVED: 2, REJECTED: 0, ALL: 4 },
    "counts follow the search"
  );

  const byProvider = await admin("GET", `/listings?status=ALL&q=${q}&providerId=${acc.provider2ProfileId}`);
  assert.deepEqual(byProvider.json.data.listings.map((l) => l.id), [listings.other]);

  const byCity = await admin("GET", `/listings?status=ALL&q=${q}&city=aqaba`);
  assert.deepEqual(byCity.json.data.listings.map((l) => l.id), [listings.other]);

  const byCategory = await admin("GET", `/listings?status=APPROVED&q=${q}&categoryId=${venuesId}`);
  assert.equal(byCategory.json.data.listings.length, 2);

  const byBusiness = await admin("GET", `/listings?status=ALL&q=${encodeURIComponent("Manage Biz Beta")}`);
  assert.ok(byBusiness.json.data.listings.some((l) => l.id === listings.other));
});

test("listings: pause and resume an approved listing with stale protection", async () => {
  const id = listings.approved;
  const current = (await admin("GET", `/listings/${id}`)).json.data.listing;
  assert.equal(current.isAvailable, true);

  // A stale version is refused and changes nothing
  const stale = await admin("PATCH", `/listings/${id}/availability`, {
    isAvailable: false,
    expectedUpdatedAt: new Date(Date.parse(current.updatedAt) - 1000).toISOString(),
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.error.details.stale, true);

  const paused = await admin("PATCH", `/listings/${id}/availability`, {
    isAvailable: false,
    expectedUpdatedAt: current.updatedAt,
  });
  assert.equal(paused.status, 200, JSON.stringify(paused.json));
  assert.equal(paused.json.data.listing.isAvailable, false);
  assert.equal(paused.json.data.listing.status, "APPROVED", "status is not changed");
  assert.equal((await call("GET", `/listings/${id}`)).status, 404, "hidden from the public marketplace");

  const resumed = await admin("PATCH", `/listings/${id}/availability`, {
    isAvailable: true,
    expectedUpdatedAt: paused.json.data.listing.updatedAt,
  });
  assert.equal(resumed.status, 200);
  assert.equal((await call("GET", `/listings/${id}`)).status, 200, "public again");

  // Only approved listings
  const pending = (await admin("GET", `/listings/${listings.pending}`)).json.data.listing;
  const refused = await admin("PATCH", `/listings/${listings.pending}/availability`, {
    isAvailable: false,
    expectedUpdatedAt: pending.updatedAt,
  });
  assert.equal(refused.status, 409);
  assert.equal(refused.json.error.details.status, "PENDING");
  assert.equal((await admin("PATCH", `/listings/${id}/availability`, { isAvailable: "no" })).status, 400);
});

// ---------------------------------------------------------------------------
// Bookings (read-only)
// ---------------------------------------------------------------------------

test("bookings: list, filter, search and details with history", async () => {
  const create = await call("POST", "/bookings", {
    token: acc.customer2.token,
    body: { listingId: listings.other, eventDate: day(++dayOffset), guestCount: 30, message: "History check", contactPhone: "+962 79 123 4567" },
  });
  assert.equal(create.status, 201);
  const id = create.json.data.booking.id;
  assert.equal((await call("POST", `/provider/bookings/${id}/accept`, { token: acc.provider2.token, body: { response: "Yes" } })).status, 200);
  assert.equal((await call("POST", `/bookings/${id}/cancel`, { token: acc.customer2.token })).status, 200);

  const list = await admin("GET", `/bookings?q=${encodeURIComponent(PREFIX)}`);
  assert.equal(list.status, 200);
  noSecrets(list.json);
  assert.ok(list.json.data.bookings.some((b) => b.id === id));
  assert.ok(list.json.meta.counts.CANCELLED >= 1);

  const cancelled = await admin("GET", `/bookings?q=${encodeURIComponent(PREFIX)}&status=CANCELLED`);
  assert.ok(cancelled.json.data.bookings.every((b) => b.status === "CANCELLED"));
  const byCustomer = await admin("GET", `/bookings?q=${encodeURIComponent(acc.customer2.email)}`);
  assert.deepEqual(byCustomer.json.data.bookings.map((b) => b.id), [id]);
  const byProvider = await admin("GET", `/bookings?q=${encodeURIComponent("Manage Biz Beta")}`);
  assert.ok(byProvider.json.data.bookings.some((b) => b.id === id));

  const detail = await admin("GET", `/bookings/${id}`);
  assert.equal(detail.status, 200);
  const b = detail.json.data.booking;
  noSecrets(detail.json);
  assert.deepEqual(b.history.map((h) => h.event), ["CREATED", "ACCEPTED", "CANCELLED"]);
  assert.equal(b.providerResponse, "Yes");
  assert.equal(b.contactPhone, "+962 79 123 4567");
  assert.deepEqual(b.notifications.map((n) => n.type), ["BOOKING_REQUESTED", "BOOKING_ACCEPTED"]);
  assert.equal(b.customer.id, acc.customer2.id);

  assert.equal((await admin("GET", "/bookings?status=DONE")).status, 400);
  assert.equal((await admin("GET", "/bookings/cmissing0000000")).status, 404);
});

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

test("categories: list every category with listing counts", async () => {
  const res = await admin("GET", "/categories");
  assert.equal(res.status, 200);
  const all = res.json.data.categories;
  assert.equal(all.length, await prisma.category.count());
  const venues = all.find((c) => c.id === venuesId);
  assert.ok(venues.listings.total >= 4);
  assert.ok(all.some((c) => c.id === cats.empty && c.isActive));
});

test("categories: deactivate and reactivate a category without blockers", async () => {
  const detail = await admin("GET", `/categories/${cats.empty}`);
  assert.equal(detail.json.data.category.deactivation.allowed, true);

  const off = await admin("PATCH", `/categories/${cats.empty}`, { isActive: false });
  assert.equal(off.status, 200);
  assert.equal(off.json.data.category.isActive, false);
  assert.equal(
    (await call("GET", "/categories")).json.data.categories.some((c) => c.id === cats.empty),
    false,
    "hidden from the public category list"
  );
  const on = await admin("PATCH", `/categories/${cats.empty}`, { isActive: true });
  assert.equal(on.json.data.category.isActive, true);
  assert.equal((await admin("PATCH", `/categories/${cats.empty}`, { isActive: true })).status, 200, "idempotent");
  assert.equal((await admin("PATCH", `/categories/${cats.empty}`, {})).status, 400);
  assert.equal((await admin("PATCH", "/categories/cmissing0000000", { isActive: false })).status, 404);
});

test("categories: deactivation is refused while it would break existing records", async () => {
  const p = acc.provider2.token;
  const approvedId = await makeListing(p, { titleEn: `${PREFIX} Cat Approved`, categoryId: cats.withApproved }, "APPROVED");
  await makeListing(p, { titleEn: `${PREFIX} Cat Pending`, categoryId: cats.withPending }, "PENDING");
  const bookedId = await makeListing(p, { titleEn: `${PREFIX} Cat Booked`, categoryId: cats.withBooking }, "APPROVED");
  const booking = await call("POST", "/bookings", {
    token: acc.customer.token,
    body: { listingId: bookedId, eventDate: day(++dayOffset), guestCount: 5, message: "Category booking" },
  });
  assert.equal(booking.status, 201);
  // The booked listing is no longer approved, but its request is still open
  await prisma.listing.update({ where: { id: bookedId }, data: { status: "DRAFT" } });

  for (const [key, field] of [
    ["withApproved", "approvedListings"],
    ["withPending", "pendingListings"],
    ["withBooking", "openBookings"],
  ]) {
    const res = await admin("PATCH", `/categories/${cats[key]}`, { isActive: false });
    assert.equal(res.status, 409, key);
    assert.equal(res.json.error.details.blockers[field], 1, key);
    assert.equal((await prisma.category.findUnique({ where: { id: cats[key] } })).isActive, true, `${key} unchanged`);
    const detail = await admin("GET", `/categories/${cats[key]}`);
    assert.equal(detail.json.data.category.deactivation.allowed, false, key);
  }

  // Once the blocker is gone, deactivation is allowed
  await prisma.listing.update({ where: { id: approvedId }, data: { status: "DRAFT" } });
  assert.equal((await admin("PATCH", `/categories/${cats.withApproved}`, { isActive: false })).status, 200);
});
