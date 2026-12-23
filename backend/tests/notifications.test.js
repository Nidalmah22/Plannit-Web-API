// tests/notifications.test.js
// Integration tests for in-app notifications (Phase P4): creation from booking events,
// recipients, unread count, read / read-all, pagination, ownership, duplicates and failures.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards; their
// listings, booking requests and notifications go with them by cascade. Existing listings and
// bookings (e.g. Royal Hall) are never read or changed: everything used here is created here.
// Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");
const { notifyBookingEvent } = require("../services/notification.service");

const PASSWORD = "Notify123";
const PREFIX = `notify-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
const acc = {};
const listings = {};

const day = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
let dayOffset = 10;
const freshDay = () => day(++dayOffset);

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
    body: { name: `Notify ${label}`, email, password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email, name: `Notify ${label}` };
}

async function makeListing(token, overrides) {
  const res = await call("POST", "/provider/listings", {
    token,
    body: {
      categoryId: venuesId,
      titleEn: "Notify Hall",
      titleAr: "قاعة الإشعارات",
      descriptionEn: "A hall used by the notification tests.",
      descriptionAr: "قاعة تستخدمها اختبارات الإشعارات.",
      city: "Amman",
      area: "Notify Test Area",
      locationEn: "1 Test St",
      locationAr: "شارع الاختبار 1",
      pricingType: "FIXED",
      priceAmount: "1000",
      capacity: 100,
      contactPhone: "+962 7 9000 0000",
      images: ["https://images.example.test/notify.jpg"],
      ...overrides,
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const { id } = res.json.data.listing;
  // Approved directly: this test's own listing; these tests are about notifications, not review
  await prisma.listing.update({ where: { id }, data: { status: "APPROVED" } });
  return id;
}

async function book(token, overrides = {}) {
  const res = await call("POST", "/bookings", {
    token,
    body: {
      listingId: listings.p,
      eventDate: freshDay(),
      guestCount: 40,
      message: "We would like to book your hall.",
      contactPhone: "+962 79 111 2222",
      ...overrides,
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.booking;
}

const accept = (token, id, body = {}) => call("POST", `/provider/bookings/${id}/accept`, { token, body });
const decline = (token, id, body = {}) => call("POST", `/provider/bookings/${id}/decline`, { token, body });
const list = (token, qs = "") => call("GET", `/notifications${qs}`, { token });
const unread = async (token) => {
  const res = await call("GET", "/notifications/unread-count", { token });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  return res.json.data.unreadCount;
};
const forBooking = (bookingId) =>
  prisma.notification.findMany({ where: { bookingRequestId: bookingId }, orderBy: { createdAt: "asc" } });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const venues = await prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } });
  assert.ok(venues, "seeded categories are required (npm run db:seed)");
  venuesId = venues.id;

  acc.customerA = await register("customer-a");
  acc.customerB = await register("customer-b");
  acc.providerP = await register("provider-p", { accountType: "provider", businessName: "Notify Biz P" });
  acc.providerQ = await register("provider-q", { accountType: "provider", businessName: "Notify Biz Q" });
  acc.admin = await register("admin");
  await prisma.user.update({ where: { id: acc.admin.id }, data: { role: "ADMIN" } });

  listings.p = await makeListing(acc.providerP.token, { titleEn: "P Hall", titleAr: "قاعة بي" });
  listings.q = await makeListing(acc.providerQ.token, { titleEn: "Q Hall", titleAr: "قاعة كيو" });
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Authorization and validation
// ---------------------------------------------------------------------------

test("anonymous requests get 401 on every notification endpoint", async () => {
  for (const [method, path] of [
    ["GET", "/notifications"],
    ["GET", "/notifications/unread-count"],
    ["PATCH", "/notifications/cabc123/read"],
    ["PATCH", "/notifications/read-all"],
  ]) {
    assert.equal((await call(method, path)).status, 401, `${method} ${path}`);
  }
  assert.equal((await call("GET", "/notifications", { token: "not-a-token" })).status, 401);
});

test("every role can read its own (empty) notifications", async () => {
  for (const who of ["customerB", "providerQ", "admin"]) {
    const res = await list(acc[who].token);
    assert.equal(res.status, 200, who);
    assert.ok(Array.isArray(res.json.data.notifications), who);
    assert.equal(typeof res.json.meta.unreadCount, "number", who);
  }
});

test("bad pagination and ids are rejected with 400", async () => {
  const { token } = acc.customerA;
  for (const qs of ["?limit=0", "?limit=51", "?page=0", "?page=abc", "?limit=2.5"]) {
    const res = await list(token, qs);
    assert.equal(res.status, 400, qs);
    assert.equal(res.json.error.code, "VALIDATION_ERROR", qs);
  }
  assert.equal((await call("PATCH", "/notifications/bad%20id!/read", { token })).status, 400);
});

// ---------------------------------------------------------------------------
// Creation from booking events
// ---------------------------------------------------------------------------

test("a new booking request notifies only the listing's provider", async () => {
  const beforeA = await unread(acc.customerA.token);
  const beforeQ = await unread(acc.providerQ.token);
  const booking = await book(acc.customerA.token, { guestCount: 42 });

  const rows = await forBooking(booking.id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].type, "BOOKING_REQUESTED");
  assert.equal(rows[0].recipientId, acc.providerP.id);
  assert.equal(rows[0].isRead, false);

  const res = await list(acc.providerP.token);
  const n = res.json.data.notifications.find((item) => item.bookingId === booking.id);
  assert.ok(n, "provider sees it");
  assert.equal(n.titleEn, "New booking request");
  assert.equal(n.titleAr, "طلب حجز جديد");
  assert.match(n.messageEn, /Notify customer-a/);
  assert.match(n.messageEn, /P Hall/);
  assert.match(n.messageEn, /42 guests/);
  assert.match(n.messageAr, /قاعة بي/);
  // Never the customer's email or account id, and no recipient id in the payload
  const raw = JSON.stringify(res.json);
  assert.ok(!raw.includes(acc.customerA.email), "no customer email");
  assert.ok(!raw.includes(acc.customerA.id), "no customer id");
  assert.equal("recipientId" in n, false);

  assert.equal(await unread(acc.customerA.token), beforeA, "customer is not notified of their own request");
  assert.equal(await unread(acc.providerQ.token), beforeQ, "another provider is not notified");
});

test("accepting notifies only the customer, with the reply flagged", async () => {
  const booking = await book(acc.customerA.token);
  const providerBefore = await unread(acc.providerP.token);
  const customerBefore = await unread(acc.customerA.token);
  const otherBefore = await unread(acc.customerB.token);

  const res = await accept(acc.providerP.token, booking.id, { response: "See you there!" });
  assert.equal(res.status, 200, JSON.stringify(res.json));

  const rows = await forBooking(booking.id);
  assert.deepEqual(rows.map((r) => r.type), ["BOOKING_REQUESTED", "BOOKING_ACCEPTED"]);
  const accepted = rows[1];
  assert.equal(accepted.recipientId, acc.customerA.id);
  assert.equal(accepted.titleEn, "Booking request accepted");
  assert.match(accepted.messageEn, /Notify Biz P accepted your request for “P Hall”/);
  assert.match(accepted.messageEn, /They left you a reply/);
  assert.equal(accepted.messageEn.includes("See you there!"), false, "reply text stays on the booking");

  assert.equal(await unread(acc.customerA.token), customerBefore + 1);
  assert.equal(await unread(acc.providerP.token), providerBefore, "provider is not notified of their own action");
  assert.equal(await unread(acc.customerB.token), otherBefore, "another customer is not notified");
});

test("declining notifies the customer", async () => {
  const booking = await book(acc.customerB.token);
  const before = await unread(acc.customerB.token);
  assert.equal((await decline(acc.providerP.token, booking.id)).status, 200);

  const rows = await forBooking(booking.id);
  assert.deepEqual(rows.map((r) => r.type), ["BOOKING_REQUESTED", "BOOKING_DECLINED"]);
  assert.equal(rows[1].recipientId, acc.customerB.id);
  assert.equal(rows[1].titleAr, "تم رفض طلب الحجز");
  assert.doesNotMatch(rows[1].messageEn, /reply/, "no reply was given");
  assert.equal(await unread(acc.customerB.token), before + 1);
});

test("cancelling a request does not create a notification", async () => {
  const booking = await book(acc.customerA.token);
  assert.equal((await call("POST", `/bookings/${booking.id}/cancel`, { token: acc.customerA.token })).status, 200);
  assert.deepEqual((await forBooking(booking.id)).map((r) => r.type), ["BOOKING_REQUESTED"]);
});

// ---------------------------------------------------------------------------
// Failures and duplicates
// ---------------------------------------------------------------------------

test("failed booking operations create no notifications", async () => {
  const total = () => prisma.notification.count({ where: { recipient: { email: { startsWith: PREFIX } } } });
  const start = await total();
  const { token } = acc.customerA;
  const date = freshDay();
  const base = { listingId: listings.p, guestCount: 10, message: "Hello there", eventDate: date };

  // Over capacity, invalid input, unknown listing, own listing (provider cannot book at all)
  assert.equal((await call("POST", "/bookings", { token, body: { ...base, guestCount: 101 } })).status, 400);
  assert.equal((await call("POST", "/bookings", { token, body: { ...base, message: "" } })).status, 400);
  assert.equal((await call("POST", "/bookings", { token, body: { ...base, listingId: "cnotalisting000" } })).status, 404);
  assert.equal((await call("POST", "/bookings", { token: acc.providerP.token, body: base })).status, 403);
  // Duplicate open request for the same date
  const first = await book(token, { eventDate: date });
  assert.equal((await call("POST", "/bookings", { token, body: base })).status, 409);
  assert.equal(await total(), start + 1, "only the successful request notified");

  // Accept / decline that fail: wrong provider, customer role, after a final status, past date
  assert.equal((await accept(acc.providerQ.token, first.id)).status, 404);
  assert.equal((await decline(acc.providerQ.token, first.id)).status, 404);
  assert.equal((await accept(acc.customerA.token, first.id)).status, 403);
  assert.equal((await decline(acc.providerP.token, first.id)).status, 200);
  assert.equal((await accept(acc.providerP.token, first.id)).status, 409);
  assert.equal((await decline(acc.providerP.token, first.id)).status, 409);
  assert.deepEqual((await forBooking(first.id)).map((r) => r.type), ["BOOKING_REQUESTED", "BOOKING_DECLINED"]);

  const late = await book(token);
  await prisma.bookingRequest.update({ where: { id: late.id }, data: { eventDate: new Date(`${day(-2)}T00:00:00Z`) } });
  const res = await accept(acc.providerP.token, late.id);
  assert.equal(res.status, 409);
  assert.equal(res.json.error.details.reason, "DATE_PASSED");
  assert.deepEqual((await forBooking(late.id)).map((r) => r.type), ["BOOKING_REQUESTED"]);
});

test("concurrent accept / decline calls produce exactly one notification", async () => {
  const booking = await book(acc.customerB.token);
  const results = await Promise.all([
    accept(acc.providerP.token, booking.id),
    accept(acc.providerP.token, booking.id),
    decline(acc.providerP.token, booking.id),
    accept(acc.providerP.token, booking.id),
    decline(acc.providerP.token, booking.id),
  ]);
  const ok = results.filter((r) => r.status === 200);
  assert.equal(ok.length, 1, JSON.stringify(results.map((r) => r.status)));
  assert.ok(results.every((r) => r.status === 200 || r.status === 409));

  const responses = (await forBooking(booking.id)).filter((r) => r.type !== "BOOKING_REQUESTED");
  assert.equal(responses.length, 1);
  assert.equal(responses[0].type, ok[0].json.data.booking.status === "ACCEPTED" ? "BOOKING_ACCEPTED" : "BOOKING_DECLINED");
});

test("re-notifying the same booking event is ignored (unique per request and type)", async () => {
  const booking = await book(acc.customerA.token);
  const row = await prisma.bookingRequest.findUnique({ where: { id: booking.id } });
  const added = await prisma.$transaction((tx) =>
    notifyBookingEvent(tx, "BOOKING_REQUESTED", row, { recipientId: acc.providerP.id, customerName: "Retry" })
  );
  assert.equal(added, 0);
  const rows = await forBooking(booking.id);
  assert.equal(rows.length, 1);
  assert.doesNotMatch(rows[0].messageEn, /Retry/, "the original notification is kept");
});

test("a notification is not kept when its booking change rolls back", async () => {
  const booking = await book(acc.customerA.token);
  const row = await prisma.bookingRequest.findUnique({ where: { id: booking.id } });
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await notifyBookingEvent(tx, "BOOKING_ACCEPTED", row, { recipientId: acc.customerA.id });
      throw new Error("booking change failed");
    }),
    /booking change failed/
  );
  assert.deepEqual((await forBooking(booking.id)).map((r) => r.type), ["BOOKING_REQUESTED"]);
});

// ---------------------------------------------------------------------------
// Reading, unread count and ownership
// ---------------------------------------------------------------------------

test("pagination is newest first with consistent meta", async () => {
  const provider = await register("provider-pages", { accountType: "provider", businessName: "Pages Biz" });
  const listingId = await makeListing(provider.token, { titleEn: "Pages Hall" });
  const created = [];
  for (let i = 0; i < 5; i += 1) created.push(await book(acc.customerA.token, { listingId }));

  const page1 = await list(provider.token, "?limit=2&page=1");
  const page2 = await list(provider.token, "?limit=2&page=2");
  const page3 = await list(provider.token, "?limit=2&page=3");
  const page4 = await list(provider.token, "?limit=2&page=4");
  assert.equal(page1.status, 200);
  assert.deepEqual(page1.json.meta, { page: 1, limit: 2, total: 5, totalPages: 3, unreadCount: 5 });
  assert.equal(page3.json.data.notifications.length, 1);
  assert.equal(page4.json.data.notifications.length, 0);

  const ids = [page1, page2, page3].flatMap((p) => p.json.data.notifications.map((n) => n.bookingId));
  assert.deepEqual(ids, created.map((b) => b.id).reverse(), "newest first, no gaps or repeats");
  const times = [page1, page2, page3].flatMap((p) => p.json.data.notifications.map((n) => Date.parse(n.createdAt)));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));

  const defaults = await list(provider.token);
  assert.equal(defaults.json.meta.page, 1);
  assert.equal(defaults.json.meta.limit, 20);
});

test("mark one as read, then all as read; unread count follows", async () => {
  const provider = await register("provider-read", { accountType: "provider", businessName: "Read Biz" });
  const listingId = await makeListing(provider.token, { titleEn: "Read Hall" });
  for (let i = 0; i < 3; i += 1) await book(acc.customerB.token, { listingId });
  const { token } = provider;
  assert.equal(await unread(token), 3);

  const items = (await list(token)).json.data.notifications;
  const target = items[1];
  const res = await call("PATCH", `/notifications/${target.id}/read`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.notification.isRead, true);
  assert.ok(res.json.data.notification.readAt);
  assert.equal(res.json.data.unreadCount, 2);
  assert.equal(await unread(token), 2);

  // Idempotent: reading it again keeps the first read time
  const again = await call("PATCH", `/notifications/${target.id}/read`, { token });
  assert.equal(again.status, 200);
  assert.equal(again.json.data.notification.readAt, res.json.data.notification.readAt);
  assert.equal(again.json.data.unreadCount, 2);

  const all = await call("PATCH", "/notifications/read-all", { token });
  assert.equal(all.status, 200);
  assert.equal(all.json.data.updated, 2);
  assert.equal(all.json.data.unreadCount, 0);
  assert.equal(await unread(token), 0);
  const after = (await list(token)).json;
  assert.ok(after.data.notifications.every((n) => n.isRead && n.readAt));
  assert.equal(after.meta.unreadCount, 0);

  const none = await call("PATCH", "/notifications/read-all", { token });
  assert.equal(none.json.data.updated, 0);
});

test("users cannot see or change someone else's notifications", async () => {
  const booking = await book(acc.customerA.token);
  const [mine] = await forBooking(booking.id); // provider P's BOOKING_REQUESTED
  assert.equal(mine.isRead, false);

  for (const who of ["customerA", "providerQ", "admin"]) {
    const { token } = acc[who];
    const res = await call("PATCH", `/notifications/${mine.id}/read`, { token });
    assert.equal(res.status, 404, who);
    const ids = (await list(token, "?limit=50")).json.data.notifications.map((n) => n.id);
    assert.equal(ids.includes(mine.id), false, `${who} list`);
    assert.equal((await call("PATCH", "/notifications/read-all", { token })).status, 200);
  }
  // A body naming another recipient is ignored
  await call("PATCH", "/notifications/read-all", {
    token: acc.providerQ.token,
    body: { recipientId: acc.providerP.id },
  });

  const still = await prisma.notification.findUnique({ where: { id: mine.id } });
  assert.equal(still.isRead, false, "unchanged by other users");
  assert.equal((await call("PATCH", "/notifications/cmissing00000/read", { token: acc.providerP.token })).status, 404);
});
