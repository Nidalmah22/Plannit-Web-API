// tests/admin.review.test.js
// Integration tests for Phase 3A: the admin listing review API and the local-only
// admin promotion script.
//
// Runs the real Express app on a random port against the database in .env.
// Every account it creates uses a unique email prefix and is deleted afterwards (their
// profiles, listings and images go with them by cascade). Listings that already exist in
// the database are never changed: assertions only look at this file's own listings.
// Run with: npm test

require("dotenv").config({ quiet: true });

const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PASSWORD = "AdminTest123";
const PREFIX = `admin-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venueId;
const accounts = {};

async function call(method, urlPath, { body, token } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, json };
}

async function register(label, extra = {}) {
  const email = nextEmail(label);
  const res = await call("POST", "/auth/register", {
    body: { name: `Test ${label}`, email, password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email };
}

const completeListing = (overrides = {}) => ({
  categoryId: venueId,
  titleEn: "Review Hall",
  titleAr: "قاعة المراجعة",
  descriptionEn: "A complete listing used by the admin review tests.",
  descriptionAr: "خدمة مكتملة تستخدم في اختبارات مراجعة الإدارة.",
  city: "Amman",
  area: "Sweifieh",
  locationEn: "5 Test St",
  pricingType: "FIXED",
  priceAmount: "2500",
  capacity: 250,
  whatsappPhone: "+962 79 000 1111",
  images: ["https://images.example.test/review-1.jpg", "https://images.example.test/review-2.jpg"],
  ...overrides,
});

async function createListing(token, overrides) {
  const res = await call("POST", "/provider/listings", { token, body: completeListing(overrides) });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.listing;
}

async function createPending(token, overrides) {
  const listing = await createListing(token, overrides);
  const res = await call("POST", `/provider/listings/${listing.id}/submit`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  return res.json.data.listing;
}

const dbListing = (id) =>
  prisma.listing.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } } } });

// The version (updatedAt) an admin sees when opening the listing, read like the admin page does
async function versionOf(id) {
  const res = await call("GET", `/admin/listings/${id}`, { token: accounts.admin.token });
  return res.status === 200 ? res.json.data.listing.updatedAt : "2000-01-01T00:00:00.000Z";
}

// Decisions send the version the admin reviewed; by default the current one
const approve = async (id, token = accounts.admin.token, version) =>
  call("POST", `/admin/listings/${id}/approve`, {
    token,
    body: { expectedUpdatedAt: version === undefined ? await versionOf(id) : version },
  });
const reject = async (id, reason, token = accounts.admin.token, version) =>
  call("POST", `/admin/listings/${id}/reject`, {
    token,
    body: {
      expectedUpdatedAt: version === undefined ? await versionOf(id) : version,
      ...(reason === undefined ? {} : { reason }),
    },
  });

const REASON = "Please add real photos of the hall instead of stock images.";

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const venue = await prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } });
  assert.ok(venue, "seeded categories are required (npm run db:seed)");
  venueId = venue.id;

  accounts.customer = await register("customer");
  accounts.providerA = await register("provider-a", { accountType: "provider", businessName: "Hall Owner A" });
  accounts.providerB = await register("provider-b", { accountType: "provider", businessName: "Hall Owner B" });
  accounts.admin = await register("admin");
  accounts.admin2 = await register("admin2");
  // Admins can only be made directly in the database (here) or with scripts/promote-admin.js
  await prisma.user.updateMany({
    where: { id: { in: [accounts.admin.id, accounts.admin2.id] } },
    data: { role: "ADMIN" },
  });
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

test("only admins can use the admin API: anonymous 401, customers and providers 403", async () => {
  const pending = await createPending(accounts.providerA.token);
  const endpoints = [
    ["GET", "/admin/listings"],
    ["GET", `/admin/listings/${pending.id}`],
    ["POST", `/admin/listings/${pending.id}/approve`, { expectedUpdatedAt: pending.updatedAt }],
    ["POST", `/admin/listings/${pending.id}/reject`, { reason: REASON, expectedUpdatedAt: pending.updatedAt }],
  ];
  for (const [method, urlPath, body] of endpoints) {
    assert.equal((await call(method, urlPath, { body })).status, 401, `anonymous ${method} ${urlPath}`);
    for (const who of ["customer", "providerA", "providerB"]) {
      const res = await call(method, urlPath, { body, token: accounts[who].token });
      assert.equal(res.status, 403, `${who} ${method} ${urlPath}`);
      assert.equal(res.json.error.code, "FORBIDDEN");
    }
  }
  // The owner cannot review their own listing either, and nothing changed
  const stored = await dbListing(pending.id);
  assert.equal(stored.status, "PENDING");
  assert.equal(stored.reviewedAt, null);
  assert.equal(stored.reviewedById, null);
  assert.equal(stored.rejectionReason, null);
});

test("providers cannot approve or reject through the provider API", async () => {
  const { token } = accounts.providerA;
  const pending = await createPending(token);

  for (const urlPath of [`/provider/listings/${pending.id}/approve`, `/provider/listings/${pending.id}/reject`]) {
    assert.equal((await call("POST", urlPath, { token, body: { reason: REASON } })).status, 404, urlPath);
  }

  // Review fields sent by a provider are ignored (stripped by the validator)
  const sneaky = await call("PATCH", `/provider/listings/${pending.id}`, {
    token,
    body: {
      status: "APPROVED",
      rejectionReason: "none",
      reviewedAt: new Date().toISOString(),
      reviewedById: accounts.admin.id,
      landmark: "Next to the park",
    },
  });
  assert.equal(sneaky.status, 200, JSON.stringify(sneaky.json));
  const stored = await dbListing(pending.id);
  assert.equal(stored.status, "PENDING");
  assert.equal(stored.rejectionReason, null);
  assert.equal(stored.reviewedAt, null);
  assert.equal(stored.reviewedById, null);
});

test("an admin cannot be created through registration", async () => {
  for (const accountType of ["admin", "ADMIN"]) {
    const res = await call("POST", "/auth/register", {
      body: { name: "Wannabe", email: nextEmail("wannabe"), password: PASSWORD, accountType },
    });
    assert.equal(res.status, 400, accountType);
  }
  const roleField = await call("POST", "/auth/register", {
    body: { name: "Wannabe", email: nextEmail("wannabe-role"), password: PASSWORD, role: "ADMIN", isAdmin: true },
  });
  assert.equal(roleField.status, 201);
  assert.equal(roleField.json.data.user.role, "CUSTOMER");
  assert.equal((await call("GET", "/admin/listings", { token: roleField.json.data.token })).status, 403);
});

// ---------------------------------------------------------------------------
// Review queue
// ---------------------------------------------------------------------------

test("the review queue lists PENDING listings with provider, category, location, price and images", async () => {
  const draft = await createListing(accounts.providerA.token, { titleEn: "Queue Draft" });
  const first = await createPending(accounts.providerA.token, { titleEn: "Queue First" });
  const second = await createPending(accounts.providerB.token, { titleEn: "Queue Second", area: "Abdoun" });

  const ids = [];
  let page = 1;
  let listings = [];
  for (;;) {
    const res = await call("GET", `/admin/listings?limit=100&page=${page}`, { token: accounts.admin.token });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.ok(res.json.data.listings.every((l) => l.status === "PENDING"));
    listings = listings.concat(res.json.data.listings);
    ids.push(...res.json.data.listings.map((l) => l.id));
    assert.ok(res.json.meta.counts.PENDING >= 2);
    if (page >= res.json.meta.totalPages) break;
    page += 1;
  }
  assert.ok(ids.includes(first.id) && ids.includes(second.id));
  assert.ok(!ids.includes(draft.id), "drafts are not in the review queue");
  assert.ok(ids.indexOf(first.id) < ids.indexOf(second.id), "oldest submission first");

  const item = listings.find((l) => l.id === second.id);
  assert.equal(item.provider.businessName, "Hall Owner B");
  assert.equal(item.provider.accountName, "Test provider-b");
  assert.equal(item.category.slug, "venues");
  assert.equal(item.city, "Amman");
  assert.equal(item.area, "Abdoun");
  assert.equal(item.locationEn, "5 Test St");
  assert.equal(item.pricingType, "FIXED");
  assert.equal(item.priceAmount, "2500.00");
  assert.equal(item.currency, "JOD");
  assert.deepEqual(item.images.map((i) => i.url), completeListing().images);
  assert.equal(item.completeness.readyForReview, true);
  assert.equal(item.reviewedBy, null);
  // No credentials or account email in the admin view
  const raw = JSON.stringify(item);
  assert.ok(!raw.includes(accounts.providerB.email));
  assert.ok(!/passwordHash|tokenVersion/.test(raw));

  const drafts = await call("GET", "/admin/listings?status=DRAFT&limit=100", { token: accounts.admin.token });
  assert.ok(drafts.json.data.listings.every((l) => l.status === "DRAFT"));
  for (const query of ["status=LIVE", "page=0", "limit=101"]) {
    assert.equal((await call("GET", `/admin/listings?${query}`, { token: accounts.admin.token })).status, 400, query);
  }

  const one = await call("GET", `/admin/listings/${draft.id}`, { token: accounts.admin.token });
  assert.equal(one.status, 200);
  assert.equal(one.json.data.listing.status, "DRAFT");
  assert.equal((await call("GET", "/admin/listings/cnotarealid000000000000000", { token: accounts.admin.token })).status, 404);
  assert.equal((await call("GET", "/admin/listings/bad..id", { token: accounts.admin.token })).status, 400);
});

// ---------------------------------------------------------------------------
// Approve / reject
// ---------------------------------------------------------------------------

test("approving a PENDING listing makes it APPROVED and public, records the reviewer, changes nothing else", async () => {
  const pending = await createPending(accounts.providerA.token, { titleEn: "To Approve" });
  const before = await dbListing(pending.id);
  assert.equal((await call("GET", `/listings/${pending.id}`)).status, 404, "not public while pending");

  const res = await approve(pending.id);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const listing = res.json.data.listing;
  assert.equal(listing.status, "APPROVED");
  assert.equal(listing.rejectionReason, null);
  assert.ok(listing.reviewedAt);
  assert.deepEqual(listing.reviewedBy, { id: accounts.admin.id, name: "Test admin" });

  const after = await dbListing(pending.id);
  assert.equal(after.status, "APPROVED");
  assert.equal(after.reviewedById, accounts.admin.id);
  assert.ok(after.reviewedAt instanceof Date);
  // Ownership and content are untouched
  for (const field of ["providerProfileId", "categoryId", "titleEn", "titleAr", "descriptionEn", "city", "area", "capacity", "whatsappPhone", "isAvailable"]) {
    assert.deepEqual(after[field], before[field], field);
  }
  assert.equal(after.priceAmount.toString(), before.priceAmount.toString());
  assert.deepEqual(after.images.map((i) => i.id), before.images.map((i) => i.id));

  assert.equal((await call("GET", `/listings/${pending.id}`)).status, 200, "public after approval");
  const own = await call("GET", `/provider/listings/${pending.id}`, { token: accounts.providerA.token });
  assert.equal(own.json.data.listing.status, "APPROVED");
  assert.equal("reviewedBy" in own.json.data.listing, false, "providers do not see who reviewed");
});

test("rejecting requires a reason, which is stored and shown only to the owner", async () => {
  const pending = await createPending(accounts.providerA.token, { titleEn: "To Reject" });

  const badReasons = [undefined, "", "   ", "too short", "x".repeat(1001), 42, null];
  for (const reason of badReasons) {
    const res = await reject(pending.id, reason);
    assert.equal(res.status, 400, `reason ${JSON.stringify(reason)}`);
    assert.ok(res.json.error.details.some((d) => d.field === "reason"));
  }
  assert.equal((await dbListing(pending.id)).status, "PENDING", "invalid rejections change nothing");

  const res = await reject(pending.id, `  ${REASON}  `);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.listing.status, "REJECTED");
  assert.equal(res.json.data.listing.rejectionReason, REASON);

  const stored = await dbListing(pending.id);
  assert.equal(stored.status, "REJECTED");
  assert.equal(stored.rejectionReason, REASON);
  assert.equal(stored.reviewedById, accounts.admin.id);
  assert.ok(stored.reviewedAt);
  assert.equal(stored.isAvailable, true);

  const own = await call("GET", `/provider/listings/${pending.id}`, { token: accounts.providerA.token });
  assert.equal(own.json.data.listing.rejectionReason, REASON);
  assert.equal((await call("GET", `/provider/listings/${pending.id}`, { token: accounts.providerB.token })).status, 404);
  assert.equal((await call("GET", `/listings/${pending.id}`)).status, 404, "rejected listings are never public");
});

test("only PENDING listings can be approved or rejected (409 otherwise, nothing changes)", async () => {
  const { token } = accounts.providerA;
  const draft = await createListing(token, { titleEn: "Still Draft" });
  const approved = await createPending(token, { titleEn: "Already Approved" });
  assert.equal((await approve(approved.id)).status, 200);
  const rejected = await createPending(token, { titleEn: "Already Rejected" });
  assert.equal((await reject(rejected.id, REASON)).status, 200);

  for (const listing of [draft, approved, rejected]) {
    const before = await dbListing(listing.id);
    for (const res of [await approve(listing.id), await reject(listing.id, REASON)]) {
      assert.equal(res.status, 409, `${before.status}`);
      assert.equal(res.json.error.code, "CONFLICT");
      assert.equal(res.json.error.details.status, before.status);
    }
    const after = await dbListing(listing.id);
    assert.equal(after.status, before.status);
    assert.equal(after.rejectionReason, before.rejectionReason);
    assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());
  }

  assert.equal((await approve("cnotarealid000000000000000")).status, 404);
  assert.equal((await reject("cnotarealid000000000000000", REASON)).status, 404);
});

test("two simultaneous decisions on one listing: exactly one wins", async () => {
  const pending = await createPending(accounts.providerB.token, { titleEn: "Race" });
  const version = await versionOf(pending.id);
  const results = await Promise.all([
    approve(pending.id, accounts.admin.token, version),
    reject(pending.id, REASON, accounts.admin2.token, version),
    approve(pending.id, accounts.admin2.token, version),
  ]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409, 409], JSON.stringify(results.map((r) => r.json)));

  const winner = results.find((r) => r.status === 200).json.data.listing;
  const stored = await dbListing(pending.id);
  assert.equal(stored.status, winner.status);
  assert.equal(stored.rejectionReason, winner.status === "REJECTED" ? REASON : null);
});

test("an incomplete PENDING listing cannot be approved, but can be rejected", async () => {
  const pending = await createPending(accounts.providerA.token, { titleEn: "Became Incomplete" });
  // Simulates a listing that was submitted before today's completeness rules
  await prisma.listingImage.deleteMany({ where: { listingId: pending.id } });

  const res = await approve(pending.id);
  assert.equal(res.status, 409);
  assert.deepEqual(res.json.error.details.missing, ["images"]);
  assert.equal((await dbListing(pending.id)).status, "PENDING");

  assert.equal((await reject(pending.id, "Please add at least one photo of the venue.")).status, 200);
});

test("rejected -> fixed -> resubmitted -> approved; approval clears the old reason", async () => {
  const { token } = accounts.providerA;
  const pending = await createPending(token, { titleEn: "Second Chance" });
  assert.equal((await reject(pending.id, REASON)).status, 200);

  // The provider fixes it and submits again; the admin still sees the previous reason
  const fix = await call("PATCH", `/provider/listings/${pending.id}`, {
    token,
    body: { images: ["https://images.example.test/real-hall.jpg"] },
  });
  assert.equal(fix.status, 200);
  assert.equal(fix.json.data.listing.status, "REJECTED");
  const resubmit = await call("POST", `/provider/listings/${pending.id}/submit`, { token });
  assert.equal(resubmit.json.data.listing.status, "PENDING");
  const queued = await call("GET", `/admin/listings/${pending.id}`, { token: accounts.admin.token });
  assert.equal(queued.json.data.listing.rejectionReason, REASON);
  // ...but the provider only sees a reason while the listing is REJECTED
  assert.equal(resubmit.json.data.listing.rejectionReason, null);
  const ownPending = await call("GET", `/provider/listings/${pending.id}`, { token });
  assert.equal(ownPending.json.data.listing.rejectionReason, null);

  const ok = await approve(pending.id, accounts.admin2.token);
  assert.equal(ok.status, 200);
  const stored = await dbListing(pending.id);
  assert.equal(stored.status, "APPROVED");
  assert.equal(stored.rejectionReason, null);
  assert.equal(stored.reviewedById, accounts.admin2.id);

  // Editing the approved listing sends it back to the queue (existing rule)
  await call("PATCH", `/provider/listings/${pending.id}`, { token, body: { priceAmount: "2600" } });
  assert.equal((await dbListing(pending.id)).status, "PENDING");
});

test("deleting a reviewing admin keeps the listing and its decision", async () => {
  const tempAdmin = await register("temp-admin");
  await prisma.user.update({ where: { id: tempAdmin.id }, data: { role: "ADMIN" } });
  const pending = await createPending(accounts.providerB.token, { titleEn: "Reviewer Leaves" });
  assert.equal((await approve(pending.id, tempAdmin.token)).status, 200);

  await prisma.user.delete({ where: { id: tempAdmin.id } });
  const stored = await dbListing(pending.id);
  assert.equal(stored.status, "APPROVED");
  assert.equal(stored.reviewedById, null);
  assert.ok(stored.reviewedAt);
});

// ---------------------------------------------------------------------------
// Local-only admin promotion script
// ---------------------------------------------------------------------------

function runPromote(args, env = {}) {
  const result = spawnSync(process.execPath, [path.join(__dirname, "..", "scripts", "promote-admin.js"), ...args], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return { code: result.status, out: `${result.stdout}${result.stderr}` };
}

test("promote-admin: dry run by default, promotes only customers, signs out, refuses non-local use", async () => {
  const person = await register("promote-me");
  const role = async () => (await prisma.user.findUnique({ where: { id: person.id }, select: { role: true } })).role;

  const dry = runPromote([person.email]);
  assert.equal(dry.code, 0, dry.out);
  assert.match(dry.out, /DRY RUN/);
  assert.equal(await role(), "CUSTOMER");

  const done = runPromote([person.email, "--confirm"]);
  assert.equal(done.code, 0, done.out);
  assert.equal(await role(), "ADMIN");
  assert.ok(!/postgres(ql)?:\/\//i.test(done.out), "no connection string printed");
  // Old sessions are signed out; a fresh login has admin access
  assert.equal((await call("GET", "/auth/me", { token: person.token })).status, 401);
  const login = await call("POST", "/auth/login", { body: { email: person.email, password: PASSWORD } });
  assert.equal(login.status, 200);
  assert.equal(login.json.data.user.role, "ADMIN");
  assert.equal((await call("GET", "/admin/listings", { token: login.json.data.token })).status, 200);

  const demote = runPromote([person.email, "--demote", "--confirm"]);
  assert.equal(demote.code, 0, demote.out);
  assert.equal(await role(), "CUSTOMER");

  // Refusals (nothing changes)
  const provider = runPromote([accounts.providerA.email, "--confirm"]);
  assert.notEqual(provider.code, 0);
  assert.match(provider.out, /only a CUSTOMER/);
  assert.equal((await prisma.user.findUnique({ where: { id: accounts.providerA.id } })).role, "PROVIDER");

  assert.notEqual(runPromote([nextEmail("nobody"), "--confirm"]).code, 0);
  assert.notEqual(runPromote(["not-an-email", "--confirm"]).code, 0);
  assert.notEqual(runPromote([person.email, "--force"]).code, 0);

  const remote = runPromote([person.email, "--confirm"], {
    DATABASE_URL: "postgresql://user:secret@db.example.test:5432/plannit",
  });
  assert.notEqual(remote.code, 0);
  assert.match(remote.out, /on this machine/);
  assert.ok(!remote.out.includes("secret"));

  const production = runPromote([person.email, "--confirm"], { NODE_ENV: "production" });
  assert.notEqual(production.code, 0);
  assert.match(production.out, /production/);
  assert.equal(await role(), "CUSTOMER");
});

// ---------------------------------------------------------------------------
// Review polish: stale review protection and provider rejection feedback
// ---------------------------------------------------------------------------

test("decisions require the reviewed version; a malformed version is refused", async () => {
  const pending = await createPending(accounts.providerA.token, { titleEn: "Needs Version" });
  for (const body of [{}, { expectedUpdatedAt: "" }, { expectedUpdatedAt: "yesterday" }, { expectedUpdatedAt: 1734900000000 }, { expectedUpdatedAt: "2026-13-45T99:00:00Z" }]) {
    const a = await call("POST", `/admin/listings/${pending.id}/approve`, { token: accounts.admin.token, body });
    assert.equal(a.status, 400, `approve ${JSON.stringify(body)}`);
    assert.ok(a.json.error.details.some((d) => d.field === "expectedUpdatedAt"));
    const r = await call("POST", `/admin/listings/${pending.id}/reject`, { token: accounts.admin.token, body: { ...body, reason: REASON } });
    assert.equal(r.status, 400, `reject ${JSON.stringify(body)}`);
  }
  // Wrong role is still refused before any validation
  const forbidden = await call("POST", `/admin/listings/${pending.id}/approve`, { token: accounts.providerA.token, body: {} });
  assert.equal(forbidden.status, 403);
  assert.equal((await dbListing(pending.id)).status, "PENDING");
});

test("a listing changed after the admin opened it cannot be approved or rejected (409 stale)", async () => {
  const { token } = accounts.providerA;
  const pending = await createPending(token, { titleEn: "Changed Under Review" });
  const seen = await versionOf(pending.id); // the admin opens the listing

  // The provider edits the pending listing afterwards (still complete, still PENDING)
  const edit = await call("PATCH", `/provider/listings/${pending.id}`, { token, body: { priceAmount: "9999" } });
  assert.equal(edit.status, 200);
  assert.equal(edit.json.data.listing.status, "PENDING");
  const before = await dbListing(pending.id);

  for (const res of [await approve(pending.id, accounts.admin.token, seen), await reject(pending.id, REASON, accounts.admin.token, seen)]) {
    assert.equal(res.status, 409);
    assert.equal(res.json.error.code, "CONFLICT");
    assert.equal(res.json.error.details.stale, true);
    assert.equal(res.json.error.details.currentUpdatedAt, before.updatedAt.toISOString());
  }
  const after = await dbListing(pending.id);
  assert.equal(after.status, "PENDING");
  assert.equal(after.reviewedAt, null);
  assert.equal(after.rejectionReason, null);
  assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());

  // An older or a future version is stale too; only the current one works
  assert.equal((await approve(pending.id, accounts.admin.token, "2001-01-01T00:00:00.000Z")).status, 409);
  assert.equal((await approve(pending.id, accounts.admin.token, new Date(Date.now() + 3600e3).toISOString())).status, 409);
  const fresh = await approve(pending.id, accounts.admin.token, before.updatedAt.toISOString());
  assert.equal(fresh.status, 200, JSON.stringify(fresh.json));
  assert.equal(fresh.json.data.listing.status, "APPROVED");
  assert.equal(fresh.json.data.listing.priceAmount, "9999.00", "the approved content is the version the admin reloaded");
});

test("status errors take precedence over version errors (already reviewed -> not pending)", async () => {
  const pending = await createPending(accounts.providerB.token, { titleEn: "Reviewed Then Stale" });
  const seen = await versionOf(pending.id);
  assert.equal((await reject(pending.id, REASON, accounts.admin.token, seen)).status, 200);
  const again = await approve(pending.id, accounts.admin2.token, seen);
  assert.equal(again.status, 409);
  assert.equal(again.json.error.details.status, "REJECTED");
  assert.equal(again.json.error.details.stale, undefined);
});

test("providers see the rejection reason only on REJECTED listings, never the reviewer", async () => {
  const { token } = accounts.providerB;
  const pending = await createPending(token, { titleEn: "Feedback Shown" });
  assert.equal((await reject(pending.id, REASON)).status, 200);

  const list = await call("GET", "/provider/listings", { token });
  const item = list.json.data.listings.find((l) => l.id === pending.id);
  assert.equal(item.status, "REJECTED");
  assert.equal(item.rejectionReason, REASON);
  for (const key of ["reviewedBy", "reviewedById", "provider"]) assert.equal(key in item, false, key);
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true } });
  const raw = JSON.stringify(list.json);
  assert.ok(admins.every((a) => !raw.includes(a.id)), "no admin id in provider responses");

  // The provider edits (stays REJECTED, reason still visible) and resubmits (reason hidden)
  const edited = await call("PATCH", `/provider/listings/${pending.id}`, { token, body: { landmark: "Next to the new mall" } });
  assert.equal(edited.json.data.listing.status, "REJECTED");
  assert.equal(edited.json.data.listing.rejectionReason, REASON);
  const resubmitted = await call("POST", `/provider/listings/${pending.id}/submit`, { token });
  assert.equal(resubmitted.status, 200);
  assert.equal(resubmitted.json.data.listing.status, "PENDING");
  assert.equal(resubmitted.json.data.listing.rejectionReason, null);
  const others = (await call("GET", "/provider/listings", { token })).json.data.listings.filter((l) => l.status !== "REJECTED");
  assert.ok(others.every((l) => l.rejectionReason === null));
});
