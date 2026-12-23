// tests/provider.marketplace.test.js
// Integration tests for provider profiles, the provider listings API, the categories API,
// listing validation, the "complete before review" workflow and the public listings API.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards
// (their profiles, listings and images go with them by cascade). The one temporary
// inactive category it creates is deleted too. Seeded categories are only read.
// Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");
const { signAccessToken } = require("../utils/jwt");
const { PUBLIC_LISTING_WHERE } = require("../services/marketplace.service");

const PASSWORD = "Provider123";
const PREFIX = `provider-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let categoryId; // the seeded "venues" category (capacity required)
let otherCategoryId; // the seeded "photography" category (no capacity requirement)
let inactiveCategoryId; // temporary inactive category (created here, deleted after)
const accounts = {};

async function call(method, path, { body, token, rawBody } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, json };
}

async function register(label, extra = {}) {
  const res = await call("POST", "/auth/register", {
    body: { name: `Test ${label}`, email: nextEmail(label), password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, user: res.json.data.user };
}

// A listing with every mandatory field filled in (ready for review)
const validListing = (overrides = {}) => ({
  categoryId,
  titleEn: "Crystal Hall",
  titleAr: "قاعة الكريستال",
  descriptionEn: "A bright hall for weddings and engagements.",
  descriptionAr: "قاعة مضيئة وواسعة للأعراس والخطوبات.",
  city: "Amman",
  area: "Abdoun",
  locationEn: "12 Prince Hashem St",
  locationAr: "شارع الأمير هاشم 12",
  landmark: "Near the Abdoun bridge",
  mapUrl: "https://www.google.com/maps/place/Abdoun/@31.95,35.88,15z",
  latitude: 31.951234,
  longitude: 35.882345,
  pricingType: "STARTING_FROM",
  priceAmount: "1500",
  priceMin: "1500",
  priceMax: "3000.5",
  capacity: 300,
  contactPhone: "+962 7 9000 0000",
  whatsappPhone: "+962 79 000 0000",
  contactEmail: "Hall@Example.test",
  images: ["https://images.example.test/a.jpg", "https://images.example.test/b.jpg"],
  ...overrides,
});

// The listing without some fields (removed, not set to null)
const listingWithout = (...fields) => {
  const listing = validListing();
  for (const field of fields) delete listing[field];
  return listing;
};

async function createDraft(token, body) {
  const res = await call("POST", "/provider/listings", { token, body });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.listing;
}

const submit = (token, id) => call("POST", `/provider/listings/${id}/submit`, { token });
const fieldsOf = (res) => (res.json?.error?.details || []).map((d) => d.field);

async function createListing(token, overrides) {
  const res = await call("POST", "/provider/listings", { token, body: validListing(overrides) });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.listing;
}

const dbListing = (id) =>
  prisma.listing.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } } } });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const seeded = await prisma.category.findMany({
    where: { isActive: true, slug: { in: ["venues", "photography"] } },
    select: { id: true, slug: true },
  });
  assert.equal(seeded.length, 2, "seeded categories are required (npm run db:seed)");
  categoryId = seeded.find((c) => c.slug === "venues").id;
  otherCategoryId = seeded.find((c) => c.slug === "photography").id;

  inactiveCategoryId = (
    await prisma.category.create({
      data: { slug: `${PREFIX}-inactive`, nameEn: "Inactive Test", nameAr: "فئة غير فعالة", isActive: false },
    })
  ).id;

  accounts.customer = await register("customer");
  accounts.providerA = await register("provider-a", { accountType: "provider", businessName: "Studio A" });
  accounts.providerB = await register("provider-b", { accountType: "provider" });
  accounts.admin = await register("admin");
  await prisma.user.update({ where: { id: accounts.admin.id }, data: { role: "ADMIN" } });
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Categories API
// ---------------------------------------------------------------------------

test("GET /categories is public and returns only active categories from the database", async () => {
  const res = await call("GET", "/categories");
  assert.equal(res.status, 200);
  const { categories } = res.json.data;
  const dbActive = await prisma.category.count({ where: { isActive: true } });
  assert.equal(categories.length, dbActive);
  assert.ok(categories.length >= 15);
  assert.ok(categories.every((c) => c.id && c.slug && c.nameEn && /[؀-ۿ]/.test(c.nameAr)));
  assert.ok(categories.some((c) => c.slug === "venues" && c.nameEn === "Venues & Halls"));
  assert.ok(!categories.some((c) => c.id === inactiveCategoryId), "inactive category must not be listed");
  // Category-specific requirements: venues need a capacity, other categories do not
  assert.deepEqual(categories.find((c) => c.slug === "venues").requirements, { capacity: true });
  assert.deepEqual(categories.find((c) => c.slug === "photography").requirements, { capacity: false });
  // Sorted by display order
  const orders = categories.map((c) => c.sortOrder);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
});

// ---------------------------------------------------------------------------
// Provider profiles
// ---------------------------------------------------------------------------

test("a new PROVIDER gets a profile at registration (business name given or account name)", async () => {
  const a = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerA.id } });
  assert.ok(a, "profile created at registration");
  assert.equal(a.businessName, "Studio A");

  const b = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerB.id } });
  assert.ok(b);
  assert.equal(b.businessName, "Test provider-b");
});

test("CUSTOMER and ADMIN accounts never get a provider profile", async () => {
  const customerWithBusiness = await register("customer-biz", { businessName: "Not A Business" });
  for (const id of [accounts.customer.id, accounts.admin.id, customerWithBusiness.id]) {
    assert.equal(await prisma.providerProfile.count({ where: { userId: id } }), 0);
  }
  // Calling the provider API does not create one either
  await call("GET", "/provider/profile", { token: accounts.customer.token });
  await call("GET", "/provider/profile", { token: accounts.admin.token });
  assert.equal(await prisma.providerProfile.count({ where: { userId: accounts.customer.id } }), 0);
  assert.equal(await prisma.providerProfile.count({ where: { userId: accounts.admin.id } }), 0);
});

test("an existing PROVIDER without a profile gets one automatically, exactly once", async () => {
  // Simulates a provider created before profiles existed (like the migration backfill case)
  const legacy = await prisma.user.create({
    data: { name: "Legacy Provider", email: nextEmail("legacy"), passwordHash: "x", role: "PROVIDER" },
    select: { id: true },
  });
  assert.equal(await prisma.providerProfile.count({ where: { userId: legacy.id } }), 0);
  const token = signAccessToken(legacy.id, 0);

  const [first, second] = await Promise.all([
    call("GET", "/provider/profile", { token }),
    call("GET", "/provider/profile", { token }),
  ]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(first.json.data.profile.businessName, "Legacy Provider");
  assert.equal(first.json.data.profile.id, second.json.data.profile.id);
  assert.equal(await prisma.providerProfile.count({ where: { userId: legacy.id } }), 1);
});

test("the migration backfill left no PROVIDER without a profile and no profile on a non-provider", async () => {
  const realProvidersWithout = await prisma.user.count({
    where: { role: "PROVIDER", providerProfile: null, NOT: { email: { startsWith: PREFIX } } },
  });
  assert.equal(realProvidersWithout, 0);
  assert.equal(await prisma.providerProfile.count({ where: { user: { role: { not: "PROVIDER" } } } }), 0);
});

test("a provider can view and update only their own profile", async () => {
  const { token } = accounts.providerA;
  const get = await call("GET", "/provider/profile", { token });
  assert.equal(get.status, 200);
  const profile = get.json.data.profile;
  assert.equal(profile.businessName, "Studio A");
  assert.equal("userId" in profile, false);

  const otherProfile = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerB.id } });
  const patch = await call("PATCH", "/provider/profile", {
    token,
    body: {
      businessName: "  Studio A Events ",
      description: "Weddings and engagements",
      phone: "+962 6 555 0000",
      city: "Amman",
      address: "",
      // Ignored: cannot retarget the update or change ownership
      id: otherProfile.id,
      userId: accounts.providerB.id,
    },
  });
  assert.equal(patch.status, 200);
  assert.equal(patch.json.data.profile.id, profile.id);
  assert.equal(patch.json.data.profile.businessName, "Studio A Events");
  assert.equal(patch.json.data.profile.address, null);

  const untouched = await prisma.providerProfile.findUnique({ where: { id: otherProfile.id } });
  assert.equal(untouched.businessName, otherProfile.businessName);
  assert.equal(untouched.userId, accounts.providerB.id);

  for (const body of [{ businessName: "A" }, { phone: "call me" }, { city: "x".repeat(81) }, {}]) {
    const bad = await call("PATCH", "/provider/profile", { token, body });
    assert.equal(bad.status, 400, JSON.stringify(body));
  }
});

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------

test("customers and admins get 403 and anonymous users 401 on every provider endpoint", async () => {
  const someListing = await createListing(accounts.providerA.token);
  const endpoints = [
    ["GET", "/provider/profile"],
    ["PATCH", "/provider/profile", { businessName: "Hacked" }],
    ["GET", "/provider/listings"],
    ["POST", "/provider/listings", validListing()],
    ["GET", `/provider/listings/${someListing.id}`],
    ["PATCH", `/provider/listings/${someListing.id}`, { titleEn: "Hacked" }],
    ["DELETE", `/provider/listings/${someListing.id}`],
    ["POST", `/provider/listings/${someListing.id}/submit`],
  ];
  for (const [method, path, body] of endpoints) {
    assert.equal((await call(method, path, { body })).status, 401, `anonymous ${method} ${path}`);
    for (const who of ["customer", "admin"]) {
      const res = await call(method, path, { body, token: accounts[who].token });
      assert.equal(res.status, 403, `${who} ${method} ${path}`);
      assert.equal(res.json.error.code, "FORBIDDEN");
    }
  }
  const after = await dbListing(someListing.id);
  assert.equal(after.titleEn, "Crystal Hall");
  assert.equal(after.status, "DRAFT");
});

// ---------------------------------------------------------------------------
// Own listings
// ---------------------------------------------------------------------------

test("a provider creates a listing: always DRAFT, owned by them, client status/owner ignored", async () => {
  const profileB = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerB.id } });
  const res = await call("POST", "/provider/listings", {
    token: accounts.providerA.token,
    body: validListing({
      status: "APPROVED",
      providerProfileId: profileB.id,
      userId: accounts.providerB.id,
      isFeatured: true,
    }),
  });
  assert.equal(res.status, 201);
  const listing = res.json.data.listing;
  assert.equal(listing.status, "DRAFT");
  assert.equal(listing.priceMin, "1500.00");
  assert.equal(listing.priceMax, "3000.50");
  assert.equal(listing.priceAmount, "1500.00");
  assert.equal(listing.pricingType, "STARTING_FROM");
  assert.equal(listing.currency, "JOD");
  assert.equal(listing.area, "Abdoun");
  assert.equal(listing.landmark, "Near the Abdoun bridge");
  assert.equal(listing.mapUrl, validListing().mapUrl);
  assert.equal(listing.latitude, 31.951234);
  assert.equal(listing.longitude, 35.882345);
  assert.equal(listing.whatsappPhone, "+962 79 000 0000");
  assert.deepEqual(listing.completeness, { readyForReview: true, missing: [] });
  assert.equal(listing.capacity, 300);
  assert.equal(listing.contactEmail, "hall@example.test");
  assert.equal(listing.isAvailable, true);
  assert.equal(listing.category.id, categoryId);
  assert.deepEqual(listing.images.map((i) => i.url), validListing().images);
  assert.equal("providerProfileId" in listing, false);

  const stored = await dbListing(listing.id);
  const profileA = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerA.id } });
  assert.equal(stored.providerProfileId, profileA.id);
  assert.equal(stored.status, "DRAFT");
});

test("a provider lists only their own listings, with per-status counts", async () => {
  const mine = await createListing(accounts.providerB.token, { titleEn: "B Photo", categoryId: otherCategoryId });
  const res = await call("GET", "/provider/listings", { token: accounts.providerB.token });
  assert.equal(res.status, 200);
  const { listings, summary } = res.json.data;
  assert.ok(listings.some((l) => l.id === mine.id));

  const profileB = await prisma.providerProfile.findUnique({ where: { userId: accounts.providerB.id } });
  const ownIds = (await prisma.listing.findMany({ where: { providerProfileId: profileB.id }, select: { id: true } })).map((l) => l.id);
  assert.deepEqual(listings.map((l) => l.id).sort(), ownIds.sort());
  assert.equal(summary.total, ownIds.length);
  assert.equal(summary.DRAFT, ownIds.length);

  const filtered = await call("GET", "/provider/listings?status=PENDING", { token: accounts.providerB.token });
  assert.equal(filtered.json.data.listings.length, 0);
  assert.equal((await call("GET", "/provider/listings?status=LIVE", { token: accounts.providerB.token })).status, 400);
});

test("a provider updates, pauses and deletes their own listing", async () => {
  const { token } = accounts.providerA;
  const listing = await createListing(token);

  const updated = await call("PATCH", `/provider/listings/${listing.id}`, {
    token,
    body: {
      titleEn: "Crystal Grand Hall",
      priceAmount: 2000,
      priceMin: null,
      priceMax: null,
      capacity: null,
      categoryId: otherCategoryId,
      images: ["https://images.example.test/c.jpg"],
    },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.json));
  const u = updated.json.data.listing;
  assert.equal(u.titleEn, "Crystal Grand Hall");
  assert.equal(u.priceAmount, "2000.00");
  assert.equal(u.priceMin, null);
  assert.equal(u.capacity, null);
  assert.equal(u.category.id, otherCategoryId);
  assert.deepEqual(u.images.map((i) => i.url), ["https://images.example.test/c.jpg"]);
  assert.equal((await dbListing(listing.id)).images.length, 1);

  const paused = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { isAvailable: false } });
  assert.equal(paused.json.data.listing.isAvailable, false);

  const removed = await call("DELETE", `/provider/listings/${listing.id}`, { token });
  assert.equal(removed.status, 204);
  assert.equal(await prisma.listing.count({ where: { id: listing.id } }), 0);
  assert.equal(await prisma.listingImage.count({ where: { listingId: listing.id } }), 0);
  assert.equal((await call("DELETE", `/provider/listings/${listing.id}`, { token })).status, 404);
});

test("a provider can never read, edit, submit or delete another provider's listing (404)", async () => {
  const aListing = await createListing(accounts.providerA.token);
  const before = await dbListing(aListing.id);
  const b = accounts.providerB.token;

  const attempts = [
    ["GET", `/provider/listings/${aListing.id}`],
    ["PATCH", `/provider/listings/${aListing.id}`, { titleEn: "Stolen", isAvailable: false }],
    ["POST", `/provider/listings/${aListing.id}/submit`],
    ["DELETE", `/provider/listings/${aListing.id}`],
  ];
  for (const [method, path, body] of attempts) {
    const res = await call(method, path, { token: b, body });
    assert.equal(res.status, 404, `${method} ${path}`);
    assert.equal(res.json.error.code, "NOT_FOUND");
  }

  const list = await call("GET", "/provider/listings", { token: b });
  assert.ok(!list.json.data.listings.some((l) => l.id === aListing.id));

  const after = await dbListing(aListing.id);
  assert.equal(after.titleEn, before.titleEn);
  assert.equal(after.isAvailable, before.isAvailable);
  assert.equal(after.status, "DRAFT");
  assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());
});

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

test("invalid categories are rejected: unknown, inactive or malformed", async () => {
  const { token } = accounts.providerA;
  for (const bad of ["cnotarealcategoryid0000000", inactiveCategoryId, "../etc", ""]) {
    const res = await call("POST", "/provider/listings", { token, body: validListing({ categoryId: bad }) });
    assert.equal(res.status, 400, `categoryId=${bad}`);
    assert.ok(res.json.error.details.some((d) => d.field === "categoryId"));
  }
  const listing = await createListing(token);
  const res = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { categoryId: inactiveCategoryId } });
  assert.equal(res.status, 400);
  assert.equal((await dbListing(listing.id)).categoryId, categoryId);
});

test("invalid prices, currency, capacity, contact details and titles are rejected", async () => {
  const { token } = accounts.providerA;
  const cases = [
    [{ priceMin: "3000", priceMax: "1000" }, "priceMin"],
    [{ priceAmount: -5 }, "priceAmount"],
    [{ priceAmount: 0 }, "priceAmount"],
    [{ priceAmount: "10.999" }, "priceAmount"],
    [{ priceAmount: "abc" }, "priceAmount"],
    [{ priceMax: "99999999999" }, "priceMax"],
    [{ currency: "XYZ" }, "currency"],
    [{ capacity: 0 }, "capacity"],
    [{ capacity: 1.5 }, "capacity"],
    [{ capacity: "100" }, "capacity"],
    [{ capacity: 100001 }, "capacity"],
    [{ contactEmail: "not-an-email" }, "contactEmail"],
    [{ contactPhone: "call me maybe" }, "contactPhone"],
    [{ titleEn: undefined, titleAr: undefined }, "titleEn"],
    [{ titleEn: " ", titleAr: "" }, "titleEn"],
    [{ titleEn: "x" }, "titleEn"],
    [{ titleEn: "x".repeat(121) }, "titleEn"],
    [{ city: "x" }, "city"],
    [{ area: "x" }, "area"],
    [{ pricingType: "FREE" }, "pricingType"],
    [{ whatsappPhone: "0791234567" }, "whatsappPhone"],
    [{ whatsappPhone: "+12" }, "whatsappPhone"],
    [{ descriptionEn: "x".repeat(2001) }, "descriptionEn"],
  ];
  for (const [overrides, field] of cases) {
    const res = await call("POST", "/provider/listings", { token, body: validListing(overrides) });
    assert.equal(res.status, 400, JSON.stringify(overrides));
    assert.ok(res.json.error.details.some((d) => d.field === field), `${JSON.stringify(overrides)} -> ${field}`);
  }

  // priceMin <= priceMax is also enforced against the stored values on a partial update
  const listing = await createListing(token);
  const partial = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { priceMin: "5000" } });
  assert.equal(partial.status, 400);
  assert.ok(partial.json.error.details.some((d) => d.field === "priceMin"));
  assert.equal((await dbListing(listing.id)).priceMin.toString(), "1500");
  assert.equal((await call("PATCH", `/provider/listings/${listing.id}`, { token, body: {} })).status, 400);
});

test("invalid image URLs and too many images are rejected", async () => {
  const { token } = accounts.providerA;
  const badImages = [
    ["http://images.example.test/a.jpg"],
    ["javascript:alert(1)"],
    ["ftp://images.example.test/a.jpg"],
    ["not a url"],
    ["https://user:pass@images.example.test/a.jpg"],
    [`https://images.example.test/${"a".repeat(1000)}.jpg`],
    ["https://images.example.test/same.jpg", "https://images.example.test/same.jpg"],
    Array.from({ length: 11 }, (_, i) => `https://images.example.test/${i}.jpg`),
    "https://images.example.test/a.jpg",
  ];
  for (const images of badImages) {
    const res = await call("POST", "/provider/listings", { token, body: validListing({ images }) });
    assert.equal(res.status, 400, JSON.stringify(images).slice(0, 80));
    assert.ok(res.json.error.details.some((d) => String(d.field).startsWith("images")));
  }
});

test("a full-size listing (10 images, long texts) fits the provider body limit; other routes keep 10kb", async () => {
  const listing = await createListing(accounts.providerA.token, {
    descriptionEn: "d".repeat(2000),
    descriptionAr: "ق".repeat(2000),
    images: Array.from({ length: 10 }, (_, i) => `https://images.example.test/${i}/${"p".repeat(900)}.jpg`),
  });
  assert.equal(listing.images.length, 10);

  const big = await call("POST", "/auth/login", {
    rawBody: JSON.stringify({ email: "a@b.co", password: "x", pad: "y".repeat(20000) }),
  });
  assert.equal(big.status, 413);
});

// ---------------------------------------------------------------------------
// Review workflow
// ---------------------------------------------------------------------------

test("submitting a DRAFT makes it PENDING; providers can never approve their own listing", async () => {
  const { token } = accounts.providerA;
  const listing = await createListing(token);

  // Setting the status directly is ignored
  const sneaky = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { status: "APPROVED" } });
  assert.equal(sneaky.status, 400, "status alone is not an updatable field");
  const sneaky2 = await call("PATCH", `/provider/listings/${listing.id}`, {
    token,
    body: { status: "APPROVED", titleEn: "Approved Please" },
  });
  assert.equal(sneaky2.status, 200);
  assert.equal(sneaky2.json.data.listing.status, "DRAFT");

  const submitted = await call("POST", `/provider/listings/${listing.id}/submit`, { token });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.json.data.listing.status, "PENDING");

  const again = await call("POST", `/provider/listings/${listing.id}/submit`, { token });
  assert.equal(again.status, 409);
  assert.equal(again.json.error.code, "CONFLICT");

  // There is no approve endpoint for providers
  for (const path of [`/provider/listings/${listing.id}/approve`, `/provider/listings/${listing.id}/status`]) {
    const res = await call("POST", path, { token, body: { status: "APPROVED" } });
    assert.equal(res.status, 404);
  }
  const editPending = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { status: "APPROVED", capacity: 50 } });
  assert.equal(editPending.json.data.listing.status, "PENDING");
  assert.equal((await dbListing(listing.id)).status, "PENDING");
});

test("editing an APPROVED listing sends it back to review; toggling availability does not", async () => {
  const { token } = accounts.providerA;
  const listing = await createListing(token);
  // Approval can only come from an admin (later phase): simulate it in the database
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "APPROVED" } });

  const pause = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { isAvailable: false } });
  assert.equal(pause.json.data.listing.status, "APPROVED");

  // Re-sending identical values is not a change
  const same = await call("PATCH", `/provider/listings/${listing.id}`, {
    token,
    body: { titleEn: listing.titleEn, priceMin: "1500.00", images: listing.images.map((i) => i.url) },
  });
  assert.equal(same.json.data.listing.status, "APPROVED");

  const edit = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { titleAr: "قاعة جديدة" } });
  assert.equal(edit.json.data.listing.status, "PENDING");

  // An approved listing cannot be "submitted" again
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "APPROVED" } });
  assert.equal((await call("POST", `/provider/listings/${listing.id}/submit`, { token })).status, 409);

  // A REJECTED listing can be fixed and resubmitted
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "REJECTED" } });
  const resubmit = await call("POST", `/provider/listings/${listing.id}/submit`, { token });
  assert.equal(resubmit.json.data.listing.status, "PENDING");
});

test("only APPROVED + available listings in active categories are publicly visible", async () => {
  const { token } = accounts.providerB;
  const draft = await createListing(token, { titleEn: "Draft One" });
  const pending = await createListing(token, { titleEn: "Pending One" });
  await call("POST", `/provider/listings/${pending.id}/submit`, { token });
  const rejected = await createListing(token, { titleEn: "Rejected One" });
  const approved = await createListing(token, { titleEn: "Approved One" });
  const approvedPaused = await createListing(token, { titleEn: "Approved Paused" });
  const approvedInactiveCat = await createListing(token, { titleEn: "Approved Inactive Category" });

  await prisma.listing.update({ where: { id: rejected.id }, data: { status: "REJECTED" } });
  await prisma.listing.updateMany({
    where: { id: { in: [approved.id, approvedPaused.id, approvedInactiveCat.id] } },
    data: { status: "APPROVED" },
  });
  await prisma.listing.update({ where: { id: approvedPaused.id }, data: { isAvailable: false } });
  // Move one approved listing into the inactive category directly (the API refuses it)
  await prisma.listing.update({ where: { id: approvedInactiveCat.id }, data: { categoryId: inactiveCategoryId } });

  // Public API: approved + available + active category only
  const search = await call("GET", "/listings?limit=50&city=Amman");
  assert.equal(search.status, 200);
  const publicIds = [];
  for (let page = 1; page <= search.json.meta.totalPages; page++) {
    const res = await call("GET", `/listings?limit=50&city=Amman&page=${page}`);
    publicIds.push(...res.json.data.listings.map((l) => l.id));
  }
  assert.ok(publicIds.includes(approved.id));
  for (const hidden of [draft, pending, rejected, approvedPaused, approvedInactiveCat]) {
    assert.ok(!publicIds.includes(hidden.id), `${hidden.titleEn} must not be public`);
    const detail = await call("GET", `/listings/${hidden.id}`);
    assert.equal(detail.status, 404, `${hidden.titleEn} detail must be 404`);
  }
  assert.equal((await call("GET", `/listings/${approved.id}`)).status, 200);
  // Phase P6: the owner must also be an active (not blocked) provider.
  // Admin-managed businesses (no account, listed with the owner's permission) are the only
  // other kind of profile whose approved listings may be public.
  assert.deepEqual(
    { ...PUBLIC_LISTING_WHERE },
    {
      status: "APPROVED",
      isAvailable: true,
      category: { isActive: true },
      providerProfile: {
        OR: [
          { managementType: "OWNER", user: { role: "PROVIDER", isBlocked: false } },
          { managementType: "ADMIN_MANAGED", userId: null },
        ],
      },
    }
  );

  // The public API is read-only
  for (const [method, path] of [["POST", "/listings"], ["PATCH", `/listings/${draft.id}`], ["DELETE", `/listings/${draft.id}`]]) {
    assert.equal((await call(method, path, { body: { status: "APPROVED" } })).status, 404, `${method} ${path}`);
  }
  const categories = await call("GET", "/categories");
  assert.ok(!JSON.stringify(categories.json).includes(draft.id));
});

// ---------------------------------------------------------------------------
// Complete listings: drafts may be incomplete, review requires every mandatory field
// ---------------------------------------------------------------------------

test("an incomplete listing can be saved as DRAFT and lists what is missing", async () => {
  const { token } = accounts.providerA;
  const draft = await createDraft(token, { categoryId, titleAr: "قاعة قيد الإعداد" });
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.titleEn, null);
  assert.equal(draft.city, null);
  assert.equal(draft.completeness.readyForReview, false);
  for (const field of ["titleEn", "descriptionEn", "descriptionAr", "city", "area", "pricingType", "capacity", "contact", "images"]) {
    assert.ok(draft.completeness.missing.includes(field), `missing ${field}`);
  }

  // The draft can be completed step by step
  const step = await call("PATCH", `/provider/listings/${draft.id}`, { token, body: { city: "Irbid", area: "University St" } });
  assert.equal(step.status, 200, JSON.stringify(step.json));
  assert.equal(step.json.data.listing.status, "DRAFT");
  assert.ok(!step.json.data.listing.completeness.missing.includes("city"));

  // Both names cannot be cleared
  const noName = await call("PATCH", `/provider/listings/${draft.id}`, { token, body: { titleAr: null } });
  assert.equal(noName.status, 400);
  assert.ok(fieldsOf(noName).includes("titleEn"));

  // A category is always required, even for a draft
  const noCategory = await call("POST", "/provider/listings", { token, body: { titleEn: "No Category" } });
  assert.equal(noCategory.status, 400);
  assert.ok(fieldsOf(noCategory).includes("categoryId"));
});

test("an incomplete listing cannot be submitted for review; a complete one can", async () => {
  const { token } = accounts.providerA;
  const draft = await createDraft(token, { categoryId, titleEn: "Half Done Hall", titleAr: "قاعة نصف جاهزة" });

  const refused = await submit(token, draft.id);
  assert.equal(refused.status, 400);
  assert.equal(refused.json.error.code, "VALIDATION_ERROR");
  for (const field of ["descriptionEn", "descriptionAr", "city", "area", "pricingType", "capacity", "contact", "images"]) {
    assert.ok(fieldsOf(refused).includes(field), `submit reports missing ${field}`);
  }
  assert.ok(refused.json.error.details.every((d) => d.rule === "required_for_review"));
  assert.equal((await dbListing(draft.id)).status, "DRAFT");

  // Too-short descriptions do not count as filled in
  const complete = listingWithout("categoryId");
  const shortDesc = await call("PATCH", `/provider/listings/${draft.id}`, {
    token,
    body: { ...complete, descriptionEn: "Nice hall." },
  });
  assert.equal(shortDesc.status, 200);
  assert.deepEqual(shortDesc.json.data.listing.completeness.missing, ["descriptionEn"]);
  assert.deepEqual(fieldsOf(await submit(token, draft.id)), ["descriptionEn"]);

  await call("PATCH", `/provider/listings/${draft.id}`, { token, body: { descriptionEn: complete.descriptionEn } });
  const ok = await submit(token, draft.id);
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(ok.json.data.listing.status, "PENDING");
});

test("submitting requires each mandatory field: names, descriptions, location, price, contact, images", async () => {
  const { token } = accounts.providerA;
  const cases = [
    [listingWithout("titleEn"), "titleEn"],
    [listingWithout("titleAr"), "titleAr"],
    [listingWithout("descriptionEn"), "descriptionEn"],
    [listingWithout("descriptionAr"), "descriptionAr"],
    [listingWithout("city"), "city"],
    [listingWithout("area"), "area"],
    [listingWithout("pricingType"), "pricingType"],
    [listingWithout("priceAmount"), "priceAmount"],
    [listingWithout("contactPhone", "whatsappPhone", "contactEmail"), "contact"],
    [listingWithout("images"), "images"],
    [validListing({ images: [] }), "images"],
  ];
  for (const [body, field] of cases) {
    const draft = await createDraft(token, body);
    assert.equal(draft.status, "DRAFT");
    const res = await submit(token, draft.id);
    assert.equal(res.status, 400, `missing ${field}`);
    assert.deepEqual(fieldsOf(res), [field], `missing ${field}`);
    assert.equal((await dbListing(draft.id)).status, "DRAFT");
  }

  // Any ONE contact method is enough
  for (const keep of ["contactPhone", "whatsappPhone", "contactEmail"]) {
    const others = ["contactPhone", "whatsappPhone", "contactEmail"].filter((f) => f !== keep);
    const draft = await createDraft(token, listingWithout(...others));
    assert.equal((await submit(token, draft.id)).status, 200, `only ${keep}`);
  }

  // A custom quote needs no amount; every other pricing type does
  const quote = await createDraft(token, validListing({ pricingType: "CUSTOM_QUOTE", priceAmount: null, priceMin: null, priceMax: null }));
  assert.equal((await submit(token, quote.id)).status, 200);
  for (const pricingType of ["FIXED", "PER_HOUR", "PER_PERSON"]) {
    const draft = await createDraft(token, validListing({ pricingType, priceAmount: null }));
    assert.deepEqual(fieldsOf(await submit(token, draft.id)), ["priceAmount"], pricingType);
  }
});

test("venue listings require a guest capacity; other categories do not", async () => {
  const { token } = accounts.providerA;
  const venue = await createDraft(token, listingWithout("capacity"));
  const refused = await submit(token, venue.id);
  assert.equal(refused.status, 400);
  assert.deepEqual(fieldsOf(refused), ["capacity"]);

  for (const capacity of [0, -10, 2.5, "300", 100001]) {
    const bad = await call("PATCH", `/provider/listings/${venue.id}`, { token, body: { capacity } });
    assert.equal(bad.status, 400, `capacity ${capacity}`);
    assert.ok(fieldsOf(bad).includes("capacity"));
  }
  await call("PATCH", `/provider/listings/${venue.id}`, { token, body: { capacity: 450 } });
  const ok = await submit(token, venue.id);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.data.listing.capacity, 450);

  const photographer = await createDraft(token, { ...listingWithout("capacity"), categoryId: otherCategoryId });
  assert.equal(photographer.completeness.readyForReview, true);
  assert.equal((await submit(token, photographer.id)).status, 200);
});

test("map links, coordinates and contact details are validated", async () => {
  const { token } = accounts.providerA;
  const bad = [
    [{ mapUrl: "http://www.google.com/maps/place/x" }, "mapUrl"],
    [{ mapUrl: "https://evil.example.test/maps/place/x" }, "mapUrl"],
    [{ mapUrl: "https://www.google.com/search?q=hall" }, "mapUrl"],
    [{ mapUrl: "https://user:pw@www.google.com/maps/x" }, "mapUrl"],
    [{ mapUrl: "https://google.com.evil.test/maps/x" }, "mapUrl"],
    [{ mapUrl: "javascript:alert(1)" }, "mapUrl"],
    [{ mapUrl: "not a url" }, "mapUrl"],
    [{ latitude: 91 }, "latitude"],
    [{ longitude: -181 }, "longitude"],
    [{ latitude: "31.9" }, "latitude"],
    [{ latitude: 31.9, longitude: undefined }, "longitude"],
    [{ latitude: null }, "latitude"],
    [{ contactEmail: "no-at-sign" }, "contactEmail"],
  ];
  for (const [overrides, field] of bad) {
    const res = await call("POST", "/provider/listings", { token, body: validListing(overrides) });
    assert.equal(res.status, 400, JSON.stringify(overrides));
    assert.ok(fieldsOf(res).includes(field), `${JSON.stringify(overrides)} -> ${field}: ${fieldsOf(res)}`);
  }

  const good = [
    "https://www.google.com/maps/place/Abdoun/@31.95,35.88,15z",
    "https://google.jo/maps?q=31.95,35.88",
    "https://maps.google.com/?q=31.95,35.88",
    "https://maps.app.goo.gl/AbCdEf123",
    "https://goo.gl/maps/AbCdEf123",
  ];
  for (const mapUrl of good) {
    const res = await call("POST", "/provider/listings", { token, body: validListing({ mapUrl }) });
    assert.equal(res.status, 201, mapUrl);
  }

  // Coordinates are optional (both or neither) and can be cleared together
  const noCoords = await createDraft(token, listingWithout("latitude", "longitude", "mapUrl"));
  assert.equal(noCoords.latitude, null);
  assert.equal((await submit(token, noCoords.id)).status, 200);
  const cleared = await call("PATCH", `/provider/listings/${noCoords.id}`, { token, body: { latitude: null, longitude: null } });
  assert.equal(cleared.status, 200);

  // WhatsApp "00" prefix is normalized to "+"
  const wa = await createDraft(token, validListing({ whatsappPhone: "00962 79 111 2222" }));
  assert.equal(wa.whatsappPhone, "+962 79 111 2222");
});

test("editing a listing keeps unsent fields and unchanged image records", async () => {
  const { token } = accounts.providerA;
  const listing = await createDraft(token, validListing());
  const before = await dbListing(listing.id);

  // Changing one field leaves every other field as it was
  const res = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { landmark: "Opposite the park" } });
  assert.equal(res.status, 200);
  const after = await dbListing(listing.id);
  for (const field of ["titleEn", "titleAr", "descriptionEn", "descriptionAr", "city", "area", "locationEn", "mapUrl", "pricingType", "capacity", "contactPhone", "whatsappPhone", "contactEmail"]) {
    assert.deepEqual(after[field], before[field], field);
  }
  assert.equal(after.latitude.toString(), before.latitude.toString());
  assert.equal(after.priceAmount.toString(), before.priceAmount.toString());
  assert.equal(after.landmark, "Opposite the park");
  assert.deepEqual(after.images.map((i) => i.id), before.images.map((i) => i.id), "images untouched when not sent");

  // Reordering and adding an image keeps the existing image records
  const [a, b] = before.images;
  const reordered = await call("PATCH", `/provider/listings/${listing.id}`, {
    token,
    body: { images: [b.url, a.url, "https://images.example.test/new.jpg"] },
  });
  assert.equal(reordered.status, 200);
  const imgs = (await dbListing(listing.id)).images;
  assert.deepEqual(imgs.map((i) => i.url), [b.url, a.url, "https://images.example.test/new.jpg"]);
  assert.equal(imgs[0].id, b.id);
  assert.equal(imgs[1].id, a.id);

  // Removing one image deletes only that record
  await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { images: [a.url] } });
  const remaining = (await dbListing(listing.id)).images;
  assert.deepEqual(remaining.map((i) => i.id), [a.id]);
});

test("a listing in review must stay complete; an approved one returns to review on edit", async () => {
  const { token } = accounts.providerA;
  const listing = await createDraft(token, validListing());
  assert.equal((await submit(token, listing.id)).status, 200);
  const pendingBefore = await dbListing(listing.id);

  // Removing a mandatory field from a PENDING listing is refused and nothing is saved
  for (const body of [{ images: [] }, { area: null }, { contactPhone: null, whatsappPhone: null, contactEmail: null }, { capacity: null }]) {
    const res = await call("PATCH", `/provider/listings/${listing.id}`, { token, body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  const pendingAfter = await dbListing(listing.id);
  assert.equal(pendingAfter.images.length, pendingBefore.images.length);
  assert.equal(pendingAfter.area, pendingBefore.area);
  assert.equal(pendingAfter.status, "PENDING");

  // Approved (simulated: admin approval is a later phase) -> complete edit goes back to PENDING
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "APPROVED" } });
  const edit = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { pricingType: "FIXED", priceAmount: "1750" } });
  assert.equal(edit.status, 200);
  assert.equal(edit.json.data.listing.status, "PENDING");

  // ...and an incomplete edit of an approved listing is refused, it stays APPROVED
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "APPROVED" } });
  const broken = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { images: [] } });
  assert.equal(broken.status, 400);
  assert.equal((await dbListing(listing.id)).status, "APPROVED");
  assert.equal((await dbListing(listing.id)).images.length, 2);

  // Pausing never needs completeness or review
  const pause = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { isAvailable: false } });
  assert.equal(pause.json.data.listing.status, "APPROVED");

  // A REJECTED listing may be edited freely, but only resubmitted when complete
  await prisma.listing.update({ where: { id: listing.id }, data: { status: "REJECTED" } });
  const fix = await call("PATCH", `/provider/listings/${listing.id}`, { token, body: { images: [] } });
  assert.equal(fix.json.data.listing.status, "REJECTED");
  assert.deepEqual(fieldsOf(await submit(token, listing.id)), ["images"]);
});

test("public listing details show listing contacts and location, never the provider account", async () => {
  const { token } = accounts.providerB;
  const area = `Area ${process.pid} ${Date.now()}`;
  const make = async (overrides) => {
    const l = await createDraft(token, validListing({ area, ...overrides }));
    await prisma.listing.update({ where: { id: l.id }, data: { status: "APPROVED" } });
    return l;
  };
  const big = await make({ titleEn: "Big Hall", capacity: 800, priceAmount: "5000", pricingType: "FIXED" });
  const small = await make({ titleEn: "Small Hall", capacity: 80, priceAmount: "900", pricingType: "FIXED" });
  const photo = await make({ titleEn: "Photo Studio", categoryId: otherCategoryId, capacity: null, priceAmount: "300", pricingType: "PER_HOUR" });

  const ids = async (query) => {
    const res = await call("GET", `/listings?area=${encodeURIComponent(area)}&${query}`);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    return res.json.data.listings.map((l) => l.id).sort();
  };
  assert.deepEqual(await ids(""), [big.id, small.id, photo.id].sort());
  assert.deepEqual(await ids("category=venues"), [big.id, small.id].sort());
  assert.deepEqual(await ids(`categoryId=${otherCategoryId}`), [photo.id]);
  assert.deepEqual(await ids("minCapacity=500"), [big.id]);
  assert.deepEqual(await ids("minPrice=500&maxPrice=1000"), [small.id]);
  assert.deepEqual(await ids("city=amman"), [big.id, small.id, photo.id].sort());
  assert.deepEqual(await ids("city=Zarqa"), []);
  for (const query of ["minPrice=abc", "minCapacity=0", "minPrice=10&maxPrice=5", "limit=500"]) {
    assert.equal((await call("GET", `/listings?${query}`)).status, 400, query);
  }

  const card = (await call("GET", `/listings?area=${encodeURIComponent(area)}&category=venues&minCapacity=500`)).json.data.listings[0];
  assert.equal(card.coverImage, "https://images.example.test/a.jpg");
  assert.equal(card.capacity, 800);
  assert.equal(card.priceAmount, "5000.00");
  assert.equal(card.pricingType, "FIXED");
  assert.equal(card.providerName, "Test provider-b");

  const detail = await call("GET", `/listings/${big.id}`);
  assert.equal(detail.status, 200);
  const d = detail.json.data.listing;
  assert.equal(d.area, area);
  assert.equal(d.locationEn, "12 Prince Hashem St");
  assert.equal(d.landmark, "Near the Abdoun bridge");
  assert.equal(d.mapUrl, validListing().mapUrl);
  assert.equal(d.latitude, 31.951234);
  assert.equal(d.contactPhone, "+962 7 9000 0000");
  assert.equal(d.whatsappPhone, "+962 79 000 0000");
  assert.equal(d.contactEmail, "hall@example.test");
  assert.equal(d.images.length, 2);
  assert.equal(d.category.requirements.capacity, true);

  // Nothing private: no owner ids, status internals or the provider's account email
  const raw = JSON.stringify(detail.json);
  const owner = await prisma.user.findUnique({ where: { id: accounts.providerB.id }, select: { email: true } });
  assert.ok(!raw.includes(owner.email));
  assert.ok(!raw.includes(accounts.providerB.id));
  for (const key of ["providerProfileId", "providerProfile", "userId", "status", "completeness"]) {
    assert.equal(key in d, false, key);
  }
});
