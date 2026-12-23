// tests/registration.explore.test.js
// P0 + P1 regression tests:
//  - provider sign-up saves the business name to the provider profile; customer sign-up
//    is unchanged (no profile, business name ignored);
//  - the public listings query used by the Explore page (category slug, city, price,
//    capacity, page, limit) returns only APPROVED + available listings and applies
//    every filter.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards
// (profiles, listings and images go with them by cascade). Listings use a unique city
// so existing listings are never touched or counted. Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PASSWORD = "Provider123";
const PREFIX = `p0p1-test-${Date.now()}-${process.pid}`;
const CITY = `Testcity${Date.now()}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
let photographyId;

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

const registerBody = (label, extra = {}) => ({
  name: `Test ${label}`,
  email: nextEmail(label),
  password: PASSWORD,
  ...extra,
});

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const seeded = await prisma.category.findMany({
    where: { isActive: true, slug: { in: ["venues", "photography"] } },
    select: { id: true, slug: true },
  });
  assert.equal(seeded.length, 2, "seeded categories are required (npm run db:seed)");
  venuesId = seeded.find((c) => c.slug === "venues").id;
  photographyId = seeded.find((c) => c.slug === "photography").id;
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// P0: provider registration
// ---------------------------------------------------------------------------

test("provider sign-up saves the (trimmed) business name to the provider profile", async () => {
  const res = await call("POST", "/auth/register", {
    body: registerBody("provider", { accountType: "provider", businessName: "  Royal Events Co.  " }),
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const { user, token } = res.json.data;
  assert.equal(user.role, "PROVIDER");
  assert.ok(token);

  const profile = await prisma.providerProfile.findUnique({ where: { userId: user.id } });
  assert.equal(profile.businessName, "Royal Events Co.");

  // The provider sees it through their own profile API too
  const own = await call("GET", "/provider/profile", { token });
  assert.equal(own.status, 200);
  assert.equal(own.json.data.profile.businessName, "Royal Events Co.");
});

test("an Arabic business name is saved as typed", async () => {
  const res = await call("POST", "/auth/register", {
    body: registerBody("provider-ar", { accountType: "provider", businessName: "قاعات الملكية" }),
  });
  assert.equal(res.status, 201);
  const profile = await prisma.providerProfile.findUnique({ where: { userId: res.json.data.user.id } });
  assert.equal(profile.businessName, "قاعات الملكية");
});

test("invalid business names are rejected with field businessName and create no account", async () => {
  for (const businessName of ["A", "x".repeat(121), 42]) {
    const body = registerBody("provider-bad", { accountType: "provider", businessName });
    const res = await call("POST", "/auth/register", { body });
    assert.equal(res.status, 400, `businessName=${String(businessName).slice(0, 10)}`);
    assert.equal(res.json.error.code, "VALIDATION_ERROR");
    assert.equal(res.json.error.details[0].field, "businessName");
    assert.equal(await prisma.user.count({ where: { email: body.email } }), 0);
  }
});

test("older clients without a business name still register providers (account name is used)", async () => {
  const res = await call("POST", "/auth/register", { body: registerBody("provider-legacy", { accountType: "provider" }) });
  assert.equal(res.status, 201);
  const profile = await prisma.providerProfile.findUnique({ where: { userId: res.json.data.user.id } });
  assert.equal(profile.businessName, "Test provider-legacy");
});

test("customer sign-up is unchanged: customer role, no provider profile, business name ignored", async () => {
  const plain = await call("POST", "/auth/register", { body: registerBody("customer") });
  const withBusiness = await call("POST", "/auth/register", {
    body: registerBody("customer-biz", { businessName: "Should Be Ignored" }),
  });
  for (const res of [plain, withBusiness]) {
    assert.equal(res.status, 201, JSON.stringify(res.json));
    assert.equal(res.json.data.user.role, "CUSTOMER");
    assert.deepEqual(Object.keys(res.json.data).sort(), ["expiresIn", "token", "tokenType", "user"]);
    assert.equal(await prisma.providerProfile.count({ where: { userId: res.json.data.user.id } }), 0);
  }
  // A customer can sign in as before
  const login = await call("POST", "/auth/login", { body: { email: plain.json.data.user.email, password: PASSWORD } });
  assert.equal(login.status, 200);
  assert.equal(login.json.data.user.role, "CUSTOMER");
});

// ---------------------------------------------------------------------------
// P1: public browsing as the Explore page queries it
// ---------------------------------------------------------------------------

const listingBody = (overrides = {}) => ({
  categoryId: venuesId,
  titleEn: "Explore Hall",
  titleAr: "قاعة الاستكشاف",
  descriptionEn: "A hall used by the Explore page tests.",
  descriptionAr: "قاعة تستخدمها اختبارات صفحة الاستكشاف.",
  city: CITY,
  area: "Test Area",
  locationEn: "1 Test St",
  locationAr: "شارع الاختبار 1",
  pricingType: "FIXED",
  priceAmount: "1000",
  capacity: 200,
  contactPhone: "+962 7 9000 0000",
  images: ["https://images.example.test/explore.jpg"],
  ...overrides,
});

test("the Explore query returns only APPROVED + available listings and applies every filter", async () => {
  const reg = await call("POST", "/auth/register", {
    body: registerBody("explore-provider", { accountType: "provider", businessName: "Explore Biz" }),
  });
  const { token } = reg.json.data;
  const make = async (overrides, status, isAvailable = true) => {
    const res = await call("POST", "/provider/listings", { token, body: listingBody(overrides) });
    assert.equal(res.status, 201, JSON.stringify(res.json));
    const { id } = res.json.data.listing;
    // Status set directly: this test is about what the public API shows, not the review flow
    await prisma.listing.update({ where: { id }, data: { status, isAvailable } });
    return id;
  };

  const small = await make({ titleEn: "Small Hall", priceAmount: "500", capacity: 80 }, "APPROVED");
  const big = await make({ titleEn: "Big Hall", priceAmount: "3000", capacity: 900 }, "APPROVED");
  const photo = await make(
    { titleEn: "Photo Studio", categoryId: photographyId, priceAmount: "300", capacity: null },
    "APPROVED"
  );
  const hidden = {
    draft: await make({ titleEn: "Draft Hall" }, "DRAFT"),
    pending: await make({ titleEn: "Pending Hall" }, "PENDING"),
    rejected: await make({ titleEn: "Rejected Hall" }, "REJECTED"),
    paused: await make({ titleEn: "Paused Hall" }, "APPROVED", false),
  };

  const ids = async (params) => {
    const res = await call("GET", `/listings?${new URLSearchParams({ city: CITY, page: "1", limit: "24", ...params })}`);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.deepEqual(Object.keys(res.json.meta).sort(), ["limit", "page", "total", "totalPages"]);
    return res.json.data.listings.map((l) => l.id).sort();
  };
  const sorted = (...list) => [...list].sort();

  // No other filter: the three approved + available listings only
  assert.deepEqual(await ids({}), sorted(small, big, photo));
  // City is case-insensitive (Explore sends the governorate's stored English name)
  assert.deepEqual(await ids({ city: CITY.toUpperCase() }), sorted(small, big, photo));
  // Category slug (the /explore/:categoryId chip)
  assert.deepEqual(await ids({ category: "venues" }), sorted(small, big));
  assert.deepEqual(await ids({ category: "photography" }), [photo]);
  // Price range on the listed amount
  assert.deepEqual(await ids({ minPrice: "400" }), sorted(small, big));
  assert.deepEqual(await ids({ maxPrice: "1000" }), sorted(small, photo));
  assert.deepEqual(await ids({ minPrice: "400", maxPrice: "1000" }), [small]);
  // Capacity
  assert.deepEqual(await ids({ minCapacity: "500" }), [big]);
  // Everything at once
  assert.deepEqual(await ids({ category: "venues", minPrice: "1000", maxPrice: "5000", minCapacity: "100" }), [big]);

  // Hidden listings never appear and their details pages are 404
  const all = await ids({});
  for (const [label, id] of Object.entries(hidden)) {
    assert.ok(!all.includes(id), `${label} must not be public`);
    assert.equal((await call("GET", `/listings/${id}`)).status, 404, `${label} details must be 404`);
  }
  // Every public card links to a working /listings/:id details page
  for (const id of all) assert.equal((await call("GET", `/listings/${id}`)).status, 200);

  // Card fields the Explore page renders
  const card = (await call("GET", `/listings?city=${CITY}&category=venues&minCapacity=500`)).json.data.listings[0];
  for (const key of ["id", "titleEn", "titleAr", "city", "area", "pricingType", "priceAmount", "currency", "capacity", "category", "coverImage", "providerName"]) {
    assert.ok(key in card, key);
  }
  assert.equal(card.providerName, "Explore Biz");
  assert.equal(card.coverImage, "https://images.example.test/explore.jpg");

  // Pagination meta used by "Load more"
  const page1 = await call("GET", `/listings?city=${CITY}&limit=2&page=1`);
  assert.deepEqual(page1.json.meta, { page: 1, limit: 2, total: 3, totalPages: 2 });
  const page2 = await call("GET", `/listings?city=${CITY}&limit=2&page=2`);
  assert.equal(page2.json.data.listings.length, 1);

  // Invalid filters are refused with 400 (the page validates before sending)
  for (const qs of ["minPrice=abc", "minPrice=10&maxPrice=5", "minCapacity=0", "category=Bad Slug"]) {
    assert.equal((await call("GET", `/listings?city=${CITY}&${qs}`)).status, 400, qs);
  }
});
