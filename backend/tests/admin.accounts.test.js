// tests/admin.accounts.test.js
// Integration tests for account management (Phase P6): blocking / unblocking, blocked-user
// login and API rejection, session invalidation, role changes with provider profiles,
// admin protection, audit logging and marketplace visibility.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards (their
// profiles, listings, bookings, notifications go with them; audit entries keep their
// snapshots with null links, and the ones created here are deleted too).
// Existing records are never changed. Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");

const PASSWORD = "Accounts123";
const PREFIX = `accounts-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
const acc = {};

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
    body: { name: `Accounts ${label}`, email, password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email, name: `Accounts ${label}` };
}

const login = (email, password = PASSWORD) => call("POST", "/auth/login", { body: { email, password } });

async function makeApprovedListing(token, title) {
  const res = await call("POST", "/provider/listings", {
    token,
    body: {
      categoryId: venuesId,
      titleEn: title,
      titleAr: "قاعة الحسابات",
      descriptionEn: "A hall used by the account tests.",
      descriptionAr: "قاعة تستخدمها اختبارات الحسابات.",
      city: "Amman",
      area: "Accounts Test Area",
      locationEn: "1 Test St",
      locationAr: "شارع الاختبار 1",
      pricingType: "FIXED",
      priceAmount: "1000",
      capacity: 100,
      contactPhone: "+962 7 9000 0000",
      images: ["https://images.example.test/accounts.jpg"],
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const { id } = res.json.data.listing;
  await prisma.listing.update({ where: { id }, data: { status: "APPROVED" } }); // this test's own listing
  return id;
}

const admin = (method, path, body) => call(method, `/admin${path}`, { token: acc.admin.token, body });
const block = (id, reason = "Repeated spam messages", token = acc.admin.token) =>
  call("POST", `/admin/users/${id}/block`, { token, body: { reason } });
const unblock = (id, reason = "Appeal accepted by support", token = acc.admin.token) =>
  call("POST", `/admin/users/${id}/unblock`, { token, body: { reason } });
const setRole = (id, body, token = acc.admin.token) => call("POST", `/admin/users/${id}/role`, { token, body });
const auditFor = (userId) =>
  prisma.adminAuditLog.findMany({ where: { targetUserId: userId }, orderBy: { createdAt: "asc" } });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const venues = await prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } });
  assert.ok(venues, "seeded categories are required (npm run db:seed)");
  venuesId = venues.id;

  acc.admin = await register("admin");
  acc.admin2 = await register("admin-two");
  await prisma.user.updateMany({ where: { id: { in: [acc.admin.id, acc.admin2.id] } }, data: { role: "ADMIN" } });
  acc.customer = await register("customer");
});

after(async () => {
  const ids = (await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } })).map((u) => u.id);
  await prisma.adminAuditLog.deleteMany({
    where: { OR: [{ actorId: { in: ids } }, { targetUserId: { in: ids } }, { targetEmail: { startsWith: PREFIX } }] },
  });
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Authorization and validation
// ---------------------------------------------------------------------------

test("account endpoints need a token (401) and the ADMIN role (403)", async () => {
  const provider = await register("provider-authz", { accountType: "provider", businessName: "Authz Biz" });
  const id = acc.customer.id;
  const endpoints = [
    ["POST", `/admin/users/${id}/block`, { reason: "Not allowed here" }],
    ["POST", `/admin/users/${id}/unblock`, { reason: "Not allowed here" }],
    ["POST", `/admin/users/${id}/role`, { role: "PROVIDER", reason: "Not allowed here" }],
    ["GET", "/admin/audit-logs"],
  ];
  for (const [method, path, body] of endpoints) {
    assert.equal((await call(method, path, { body })).status, 401, `anonymous ${method} ${path}`);
    for (const token of [acc.customer.token, provider.token]) {
      assert.equal((await call(method, path, { body, token })).status, 403, `${method} ${path}`);
    }
  }
  assert.equal((await prisma.user.findUnique({ where: { id } })).isBlocked, false);
  assert.equal((await auditFor(id)).length, 0);
});

test("a reason is required and validated; unknown users are 404", async () => {
  const id = acc.customer.id;
  for (const body of [{}, { reason: "" }, { reason: "abc" }, { reason: "x".repeat(501) }]) {
    const res = await call("POST", `/admin/users/${id}/block`, { token: acc.admin.token, body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal((await block("cmissing00000000")).status, 404);
  assert.equal((await call("POST", "/admin/users/bad%20id!/block", { token: acc.admin.token, body: { reason: "Valid reason" } })).status, 400);
  assert.equal((await setRole(id, { role: "PROVIDER", reason: "no" })).status, 400);
  assert.equal((await setRole(id, { role: "SUPERUSER", reason: "Valid reason" })).status, 400);
  assert.equal((await auditFor(id)).length, 0, "nothing logged for refused requests");
});

// ---------------------------------------------------------------------------
// Blocking
// ---------------------------------------------------------------------------

test("blocking rejects existing sessions and login immediately; unblocking restores login", async () => {
  const user = await register("block-me");
  const second = await login(user.email); // a second live session
  assert.equal(second.status, 200);
  assert.equal((await call("GET", "/auth/me", { token: user.token })).status, 200);
  const versionBefore = (await prisma.user.findUnique({ where: { id: user.id } })).tokenVersion;

  const res = await block(user.id, "Abusive messages to providers");
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.user.isBlocked, true);
  assert.equal(res.json.data.user.blockedReason, "Abusive messages to providers");
  const stored = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(stored.isBlocked, true);
  assert.ok(stored.blockedAt);
  assert.equal(stored.tokenVersion, versionBefore + 1, "all older tokens invalidated");

  // Every existing token is refused on every protected API
  for (const token of [user.token, second.json.data.token]) {
    for (const [method, path] of [
      ["GET", "/auth/me"],
      ["GET", "/bookings"],
      ["GET", "/notifications"],
      ["GET", "/notifications/unread-count"],
      ["GET", "/events"],
      ["GET", "/dashboard"],
    ]) {
      const r = await call(method, path, { token });
      assert.equal(r.status, 403, `${method} ${path}`);
      assert.equal(r.json.error.code, "ACCOUNT_BLOCKED", `${method} ${path}`);
    }
  }

  // Login: refused with the right password; a wrong password does not reveal the block
  const blockedLogin = await login(user.email);
  assert.equal(blockedLogin.status, 403);
  assert.equal(blockedLogin.json.error.code, "ACCOUNT_BLOCKED");
  assert.equal(blockedLogin.json.data, undefined, "no token for a blocked account");
  const wrong = await login(user.email, "WrongPassword1");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.json.error.code, "UNAUTHORIZED");

  // Already blocked: 409 and nothing new logged
  assert.equal((await block(user.id)).status, 409);

  const restored = await unblock(user.id, "Account reviewed, warning given");
  assert.equal(restored.status, 200);
  assert.equal(restored.json.data.user.isBlocked, false);
  assert.equal(restored.json.data.user.blockedReason, null);
  assert.equal((await unblock(user.id)).status, 409, "not blocked any more");

  // Old tokens stay invalid (version bumped); a fresh login works
  assert.equal((await call("GET", "/auth/me", { token: user.token })).status, 401);
  const fresh = await login(user.email);
  assert.equal(fresh.status, 200);
  assert.equal((await call("GET", "/auth/me", { token: fresh.json.data.token })).status, 200);

  const entries = await auditFor(user.id);
  assert.deepEqual(entries.map((e) => e.action), ["USER_BLOCKED", "USER_UNBLOCKED"]);
  assert.equal(entries[0].actorId, acc.admin.id);
  assert.equal(entries[0].actorEmail, acc.admin.email);
  assert.equal(entries[0].targetEmail, user.email);
  assert.equal(entries[0].reason, "Abusive messages to providers");
  assert.equal(entries[1].reason, "Account reviewed, warning given");
  assert.equal(entries[1].details.previousReason, "Abusive messages to providers");
  assert.ok(entries[0].createdAt <= entries[1].createdAt);
});

test("concurrent block requests block once and log once", async () => {
  const user = await register("block-race");
  const results = await Promise.all(Array.from({ length: 5 }, () => block(user.id, "Concurrent block test")));
  assert.equal(results.filter((r) => r.status === 200).length, 1, JSON.stringify(results.map((r) => r.status)));
  assert.ok(results.every((r) => r.status === 200 || r.status === 409));
  assert.equal((await auditFor(user.id)).length, 1);
});

test("a blocked provider's listings leave the marketplace and come back unchanged", async () => {
  const provider = await register("provider-block", { accountType: "provider", businessName: "Blocked Biz" });
  const listingId = await makeApprovedListing(provider.token, `${PREFIX} Blockable Hall`);
  const beforeRow = await prisma.listing.findUnique({ where: { id: listingId } });
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 200);

  assert.equal((await block(provider.id, "Fake listings reported")).status, 200);
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 404, "hidden while blocked");
  const search = await call("GET", "/listings?limit=50&city=Amman");
  assert.ok(!search.json.data.listings.some((l) => l.id === listingId), "not in search");
  const booking = await call("POST", "/bookings", {
    token: acc.customer.token,
    body: { listingId, eventDate: day(++dayOffset), guestCount: 5, message: "Can I book this?" },
  });
  assert.equal(booking.status, 404, "cannot be booked while blocked");
  assert.equal((await call("GET", "/provider/listings", { token: provider.token })).status, 403);

  assert.equal((await unblock(provider.id, "Listings verified")).status, 200);
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 200, "public again");
  const afterRow = await prisma.listing.findUnique({ where: { id: listingId } });
  assert.deepEqual(
    { status: afterRow.status, isAvailable: afterRow.isAvailable, updatedAt: afterRow.updatedAt },
    { status: beforeRow.status, isAvailable: beforeRow.isAvailable, updatedAt: beforeRow.updatedAt },
    "the listing row itself was never changed"
  );
});

// ---------------------------------------------------------------------------
// Admin protection
// ---------------------------------------------------------------------------

test("admin accounts cannot be blocked, demoted or changed, including the acting admin", async () => {
  for (const [label, res] of [
    ["block other admin", await block(acc.admin2.id)],
    ["block self", await block(acc.admin.id)],
    ["unblock admin", await unblock(acc.admin2.id)],
    ["demote other admin", await setRole(acc.admin2.id, { role: "CUSTOMER", reason: "Demotion attempt" })],
    ["demote self", await setRole(acc.admin.id, { role: "PROVIDER", reason: "Demotion attempt" })],
  ]) {
    assert.equal(res.status, 403, label);
    assert.equal(res.json.error.details.protected, true, label);
  }
  // No escalation: ADMIN is not an accepted target role
  const escalate = await setRole(acc.customer.id, { role: "ADMIN", reason: "Escalation attempt" });
  assert.equal(escalate.status, 400);

  for (const id of [acc.admin.id, acc.admin2.id]) {
    const row = await prisma.user.findUnique({ where: { id } });
    assert.equal(row.role, "ADMIN");
    assert.equal(row.isBlocked, false);
    assert.equal((await auditFor(id)).length, 0);
  }
  assert.equal((await prisma.user.findUnique({ where: { id: acc.customer.id } })).role, "CUSTOMER");
  // The acting admin still works
  assert.equal((await admin("GET", "/overview")).status, 200);
});

test("a role sent at registration or by a non-admin never changes roles", async () => {
  const res = await call("POST", `/admin/users/${acc.customer.id}/role`, {
    token: acc.customer.token,
    body: { role: "PROVIDER", reason: "Self promotion attempt" },
  });
  assert.equal(res.status, 403);
  assert.equal((await prisma.user.findUnique({ where: { id: acc.customer.id } })).role, "CUSTOMER");
});

// ---------------------------------------------------------------------------
// Role changes
// ---------------------------------------------------------------------------

test("customer -> provider creates a profile, invalidates sessions and grants provider access", async () => {
  const user = await register("to-provider");
  const res = await setRole(user.id, { role: "PROVIDER", reason: "Verified business documents", businessName: "New Events Co" });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.user.role, "PROVIDER");
  assert.equal(res.json.data.user.providerProfile.businessName, "New Events Co");

  assert.equal((await call("GET", "/auth/me", { token: user.token })).status, 401, "old session ended");
  const fresh = await login(user.email);
  assert.equal(fresh.json.data.user.role, "PROVIDER");
  const profile = await call("GET", "/provider/profile", { token: fresh.json.data.token });
  assert.equal(profile.status, 200);
  assert.equal(profile.json.data.profile.businessName, "New Events Co");
  assert.equal((await call("GET", "/bookings", { token: fresh.json.data.token })).status, 403);

  const [entry] = await auditFor(user.id);
  assert.equal(entry.action, "USER_ROLE_CHANGED");
  assert.equal(entry.reason, "Verified business documents");
  assert.equal(entry.details.fromRole, "CUSTOMER");
  assert.equal(entry.details.toRole, "PROVIDER");
  assert.equal(entry.details.profileCreated, true);

  // Without a business name, the account name is used (as at registration)
  const other = await register("to-provider-default");
  assert.equal((await setRole(other.id, { role: "PROVIDER", reason: "Requested by the user" })).status, 200);
  const created = await prisma.providerProfile.findUnique({ where: { userId: other.id } });
  assert.equal(created.businessName, other.name);
  assert.equal((await setRole(other.id, { role: "PROVIDER", reason: "Same role again" })).status, 409);
});

test("provider -> customer keeps the profile and listings (hidden), and back restores them", async () => {
  const provider = await register("to-customer", { accountType: "provider", businessName: "Round Trip Biz" });
  const listingId = await makeApprovedListing(provider.token, `${PREFIX} Round Trip Hall`);
  const profileBefore = await prisma.providerProfile.findUnique({ where: { userId: provider.id } });

  const down = await setRole(provider.id, { role: "CUSTOMER", reason: "Closed the business" });
  assert.equal(down.status, 200, JSON.stringify(down.json));
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 404, "hidden while not a provider");
  assert.ok(await prisma.listing.findUnique({ where: { id: listingId } }), "listing kept");
  assert.ok(await prisma.providerProfile.findUnique({ where: { id: profileBefore.id } }), "profile kept");

  const asCustomer = (await login(provider.email)).json.data.token;
  assert.equal((await call("GET", "/bookings", { token: asCustomer })).status, 200);
  assert.equal((await call("GET", "/provider/profile", { token: asCustomer })).status, 403);

  const up = await setRole(provider.id, { role: "PROVIDER", reason: "Reopened the business" });
  assert.equal(up.status, 200);
  assert.equal(up.json.data.user.providerProfile.id, profileBefore.id, "same profile reused");
  assert.equal(up.json.data.user.providerProfile.businessName, "Round Trip Biz");
  assert.equal((await call("GET", `/listings/${listingId}`)).status, 200, "public again");
  const entries = await auditFor(provider.id);
  assert.deepEqual(entries.map((e) => [e.details.fromRole, e.details.toRole]), [["PROVIDER", "CUSTOMER"], ["CUSTOMER", "PROVIDER"]]);
  assert.equal(entries[1].details.profileCreated, false);
});

test("role changes are refused while they would strand open booking requests", async () => {
  const provider = await register("open-provider", { accountType: "provider", businessName: "Open Requests Biz" });
  const listingId = await makeApprovedListing(provider.token, `${PREFIX} Open Requests Hall`);
  const customer = await register("open-customer");
  const booking = await call("POST", "/bookings", {
    token: customer.token,
    body: { listingId, eventDate: day(++dayOffset), guestCount: 5, message: "Open request" },
  });
  assert.equal(booking.status, 201);

  const providerDown = await setRole(provider.id, { role: "CUSTOMER", reason: "Should be refused" });
  assert.equal(providerDown.status, 409);
  assert.equal(providerDown.json.error.details.openBookings, 1);
  const customerUp = await setRole(customer.id, { role: "PROVIDER", reason: "Should be refused" });
  assert.equal(customerUp.status, 409);
  assert.equal(customerUp.json.error.details.openBookings, 1);
  assert.equal((await prisma.user.findUnique({ where: { id: provider.id } })).role, "PROVIDER");
  assert.equal((await prisma.user.findUnique({ where: { id: customer.id } })).role, "CUSTOMER");
  assert.equal((await auditFor(provider.id)).length + (await auditFor(customer.id)).length, 0);

  // Once the request is closed, the change is allowed
  const id = booking.json.data.booking.id;
  assert.equal((await call("POST", `/bookings/${id}/cancel`, { token: customer.token })).status, 200);
  assert.equal((await setRole(customer.id, { role: "PROVIDER", reason: "Request closed now" })).status, 200);
});

// ---------------------------------------------------------------------------
// Reading: audit log, user list and details
// ---------------------------------------------------------------------------

test("audit log list: filters, newest first, pagination; user details and list show the state", async () => {
  const user = await register("audit-list");
  await block(user.id, "First block for audit");
  await unblock(user.id, "First unblock for audit");
  await block(user.id, "Second block for audit");

  const all = await admin("GET", `/audit-logs?targetUserId=${user.id}&limit=2`);
  assert.equal(all.status, 200);
  assert.equal(all.json.meta.total, 3);
  assert.equal(all.json.meta.totalPages, 2);
  assert.deepEqual(all.json.data.entries.map((e) => e.reason), ["Second block for audit", "First unblock for audit"]);
  const blocks = await admin("GET", `/audit-logs?targetUserId=${user.id}&action=USER_BLOCKED`);
  assert.equal(blocks.json.data.entries.length, 2);
  assert.equal((await admin("GET", "/audit-logs?action=DELETE_EVERYTHING")).status, 400);

  const detail = await admin("GET", `/users/${user.id}`);
  const u = detail.json.data.user;
  assert.equal(u.isBlocked, true);
  assert.equal(u.blockedReason, "Second block for audit");
  assert.equal(u.manageable, true);
  assert.equal(u.auditLog.length, 3);
  assert.equal(u.auditLog[0].actorName, "Accounts admin");
  const raw = JSON.stringify(detail.json);
  assert.ok(!raw.includes("passwordHash") && !raw.includes("tokenVersion"));
  assert.equal((await admin("GET", `/users/${acc.admin2.id}`)).json.data.user.manageable, false);

  const blockedList = await admin("GET", `/users?q=${encodeURIComponent(PREFIX)}&status=BLOCKED`);
  assert.ok(blockedList.json.data.users.some((x) => x.id === user.id && x.isBlocked));
  assert.ok(blockedList.json.data.users.every((x) => x.isBlocked));
  const activeList = await admin("GET", `/users?q=${encodeURIComponent(PREFIX)}&status=ACTIVE`);
  assert.ok(activeList.json.data.users.every((x) => !x.isBlocked));
  assert.equal((await admin("GET", "/users?status=GONE")).status, 400);

  const overview = (await admin("GET", "/overview")).json.data.overview;
  assert.equal(overview.users.blocked, await prisma.user.count({ where: { isBlocked: true } }));
});
