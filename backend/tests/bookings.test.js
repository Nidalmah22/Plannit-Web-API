// tests/bookings.test.js
// Integration tests for booking requests (Phase P2): authorization, validation, ownership,
// status transitions, concurrency and data integrity.
//
// Runs the real Express app on a random port against the database in .env.
// Every user it creates has an email under a unique prefix and is deleted afterwards;
// their listings and booking requests go with them by cascade. The one temporary inactive
// category is deleted too. Existing listings (e.g. Royal Hall) are never read or changed:
// every listing used here is created by this file. Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const { prisma } = require("../lib/prisma");
const { MAX_PENDING_PER_CUSTOMER } = require("../services/booking.service");

const PASSWORD = "Booking123";
const PREFIX = `booking-test-${Date.now()}-${process.pid}`;
let counter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++counter}@example.test`;

let server;
let baseUrl;
let venuesId;
let inactiveCategoryId;
const acc = {};
const listings = {};

// "YYYY-MM-DD", n days from today (UTC)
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
    body: { name: `Test ${label}`, email, password: PASSWORD, ...extra },
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { id: res.json.data.user.id, token: res.json.data.token, email };
}

const listingBody = (overrides = {}) => ({
  categoryId: venuesId,
  titleEn: "Booking Hall",
  titleAr: "قاعة الحجز",
  descriptionEn: "A hall used by the booking tests.",
  descriptionAr: "قاعة تستخدمها اختبارات الحجز.",
  city: "Amman",
  area: "Booking Test Area",
  locationEn: "1 Test St",
  locationAr: "شارع الاختبار 1",
  pricingType: "FIXED",
  priceAmount: "1000",
  capacity: 100,
  contactPhone: "+962 7 9000 0000",
  images: ["https://images.example.test/booking.jpg"],
  ...overrides,
});

async function makeListing(token, overrides, status, extra = {}) {
  const res = await call("POST", "/provider/listings", { token, body: listingBody(overrides) });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const { id } = res.json.data.listing;
  // Status set directly on this test's own listing: these tests are about bookings, not review
  await prisma.listing.update({ where: { id }, data: { status, ...extra } });
  return id;
}

const bookingBody = (overrides = {}) => ({
  listingId: listings.approved,
  eventDate: freshDay(),
  guestCount: 50,
  message: "We would like to book your hall for our wedding.",
  contactPhone: "+962 79 111 2222",
  ...overrides,
});

async function book(token, overrides) {
  const res = await call("POST", "/bookings", { token, body: bookingBody(overrides) });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return res.json.data.booking;
}

const accept = (token, id, body = {}) => call("POST", `/provider/bookings/${id}/accept`, { token, body });
const decline = (token, id, body = {}) => call("POST", `/provider/bookings/${id}/decline`, { token, body });
const cancel = (token, id) => call("POST", `/bookings/${id}/cancel`, { token });
const dbBooking = (id) => prisma.bookingRequest.findUnique({ where: { id } });

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const venues = await prisma.category.findFirst({ where: { slug: "venues", isActive: true }, select: { id: true } });
  assert.ok(venues, "seeded categories are required (npm run db:seed)");
  venuesId = venues.id;
  inactiveCategoryId = (
    await prisma.category.create({
      data: { slug: `${PREFIX}-inactive`, nameEn: "Inactive Test", nameAr: "فئة غير فعالة", isActive: false },
    })
  ).id;

  acc.customerA = await register("customer-a");
  acc.customerB = await register("customer-b");
  acc.providerP = await register("provider-p", { accountType: "provider", businessName: "Booking Biz P" });
  acc.providerQ = await register("provider-q", { accountType: "provider", businessName: "Booking Biz Q" });
  acc.admin = await register("admin");
  await prisma.user.update({ where: { id: acc.admin.id }, data: { role: "ADMIN" } });

  const p = acc.providerP.token;
  listings.approved = await makeListing(p, { titleEn: "Approved Hall", titleAr: "قاعة معتمدة" }, "APPROVED");
  listings.noCapacity = await makeListing(p, { titleEn: "No Capacity Hall", capacity: 5000 }, "APPROVED");
  listings.draft = await makeListing(p, { titleEn: "Draft Hall" }, "DRAFT");
  listings.pending = await makeListing(p, { titleEn: "Pending Hall" }, "PENDING");
  listings.rejected = await makeListing(p, { titleEn: "Rejected Hall" }, "REJECTED");
  listings.paused = await makeListing(p, { titleEn: "Paused Hall" }, "APPROVED", { isAvailable: false });
  listings.inactiveCategory = await makeListing(p, { titleEn: "Inactive Category Hall" }, "APPROVED");
  await prisma.listing.update({ where: { id: listings.inactiveCategory }, data: { categoryId: inactiveCategoryId } });
  listings.ofQ = await makeListing(acc.providerQ.token, { titleEn: "Q Hall" }, "APPROVED");
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

test("anonymous requests get 401 on every booking endpoint", async () => {
  const id = "cabc123";
  for (const [method, path] of [
    ["POST", "/bookings"],
    ["GET", "/bookings"],
    ["GET", `/bookings/${id}`],
    ["POST", `/bookings/${id}/cancel`],
    ["GET", "/provider/bookings"],
    ["GET", `/provider/bookings/${id}`],
    ["POST", `/provider/bookings/${id}/accept`],
    ["POST", `/provider/bookings/${id}/decline`],
  ]) {
    const body = method === "POST" ? {} : undefined;
    assert.equal((await call(method, path, { body })).status, 401, `${method} ${path}`);
  }
});

test("only customers use /bookings; only providers use /provider/bookings (403 otherwise)", async () => {
  const booking = await book(acc.customerA.token);
  for (const who of ["providerP", "admin"]) {
    const { token } = acc[who];
    assert.equal((await call("POST", "/bookings", { token, body: bookingBody() })).status, 403, `${who} create`);
    assert.equal((await call("GET", "/bookings", { token })).status, 403, `${who} list`);
    assert.equal((await call("GET", `/bookings/${booking.id}`, { token })).status, 403, `${who} get`);
    assert.equal((await cancel(token, booking.id)).status, 403, `${who} cancel`);
  }
  for (const who of ["customerA", "admin"]) {
    const { token } = acc[who];
    assert.equal((await call("GET", "/provider/bookings", { token })).status, 403, `${who} list incoming`);
    assert.equal((await accept(token, booking.id)).status, 403, `${who} accept`);
    assert.equal((await decline(token, booking.id)).status, 403, `${who} decline`);
  }
  assert.equal((await dbBooking(booking.id)).status, "PENDING");
});

// ---------------------------------------------------------------------------
// Creating requests
// ---------------------------------------------------------------------------

test("a customer creates a request: PENDING, provider derived from the listing, client fields ignored", async () => {
  const eventDate = freshDay();
  const res = await call("POST", "/bookings", {
    token: acc.customerA.token,
    body: bookingBody({
      eventDate,
      message: "  Wedding for about fifty guests.  ",
      // All of these must be ignored
      status: "ACCEPTED",
      customerId: acc.customerB.id,
      providerProfileId: "someone-else",
      providerName: "Fake Provider",
      listingTitleEn: "Fake Title",
      respondedAt: new Date().toISOString(),
    }),
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  const b = res.json.data.booking;
  assert.equal(b.status, "PENDING");
  assert.equal(b.eventDate, eventDate);
  assert.equal(b.guestCount, 50);
  assert.equal(b.message, "Wedding for about fifty guests.");
  assert.equal(b.contactPhone, "+962 79 111 2222");
  assert.equal(b.providerResponse, null);
  assert.equal(b.respondedAt, null);
  assert.deepEqual(b.listing, {
    id: listings.approved,
    titleEn: "Approved Hall",
    titleAr: "قاعة معتمدة",
    isPublic: true,
    isDeleted: false,
  });
  assert.deepEqual(b.provider, { businessName: "Booking Biz P" });
  assert.equal(b.canCancel, true);

  const row = await dbBooking(b.id);
  const profileP = await prisma.providerProfile.findUnique({ where: { userId: acc.providerP.id } });
  assert.equal(row.customerId, acc.customerA.id);
  assert.equal(row.providerProfileId, profileP.id);
  assert.equal(row.listingId, listings.approved);
  assert.equal(row.providerName, "Booking Biz P");
  assert.equal(row.listingTitleEn, "Approved Hall");
  assert.equal(row.status, "PENDING");
  assert.equal(row.respondedAt, null);
});

test("the contact phone is optional", async () => {
  const withoutPhone = bookingBody();
  delete withoutPhone.contactPhone;
  const a = await call("POST", "/bookings", { token: acc.customerA.token, body: withoutPhone });
  assert.equal(a.status, 201);
  assert.equal(a.json.data.booking.contactPhone, null);
  const b = await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ contactPhone: "" }) });
  assert.equal(b.status, 201);
  assert.equal(b.json.data.booking.contactPhone, null);
});

test("draft, pending, rejected, paused, inactive-category and unknown listings cannot be booked (404)", async () => {
  const before = await prisma.bookingRequest.count({ where: { customerId: acc.customerB.id } });
  for (const key of ["draft", "pending", "rejected", "paused", "inactiveCategory"]) {
    const res = await call("POST", "/bookings", { token: acc.customerB.token, body: bookingBody({ listingId: listings[key] }) });
    assert.equal(res.status, 404, key);
    assert.equal(res.json.error.code, "NOT_FOUND");
  }
  const unknown = await call("POST", "/bookings", { token: acc.customerB.token, body: bookingBody({ listingId: "cdoesnotexist000" }) });
  assert.equal(unknown.status, 404);
  assert.equal(await prisma.bookingRequest.count({ where: { customerId: acc.customerB.id } }), before);
});

test("invalid input is rejected with the field name and creates nothing", async () => {
  const before = await prisma.bookingRequest.count();
  const cases = [
    [{ listingId: undefined }, "listingId"],
    [{ listingId: "bad id!" }, "listingId"],
    [{ eventDate: undefined }, "eventDate"],
    [{ eventDate: day(-1) }, "eventDate"],
    [{ eventDate: "2027-02-30" }, "eventDate"],
    [{ eventDate: "20/12/2027" }, "eventDate"],
    [{ eventDate: day(3 * 366 + 2) }, "eventDate"],
    [{ guestCount: undefined }, "guestCount"],
    [{ guestCount: 0 }, "guestCount"],
    [{ guestCount: -5 }, "guestCount"],
    [{ guestCount: 1.5 }, "guestCount"],
    [{ guestCount: "10" }, "guestCount"],
    [{ guestCount: 100001 }, "guestCount"],
    [{ message: undefined }, "message"],
    [{ message: " a " }, "message"],
    [{ message: "x".repeat(1001) }, "message"],
    [{ message: 42 }, "message"],
    [{ contactPhone: "call me" }, "contactPhone"],
    [{ contactPhone: "1".repeat(31) }, "contactPhone"],
  ];
  for (const [overrides, field] of cases) {
    const body = bookingBody(overrides);
    for (const [key, value] of Object.entries(overrides)) if (value === undefined) delete body[key];
    const res = await call("POST", "/bookings", { token: acc.customerA.token, body });
    assert.equal(res.status, 400, `${JSON.stringify(overrides).slice(0, 60)}`);
    assert.equal(res.json.error.code, "VALIDATION_ERROR");
    assert.equal(res.json.error.details[0].field, field, JSON.stringify(overrides).slice(0, 60));
  }
  // Today is allowed
  assert.equal((await call("POST", "/bookings", { token: acc.customerB.token, body: bookingBody({ eventDate: day(0) }) })).status, 201);
  assert.equal(await prisma.bookingRequest.count(), before + 1);
});

test("the guest count cannot exceed the listing capacity", async () => {
  const over = await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ guestCount: 101 }) });
  assert.equal(over.status, 400);
  assert.equal(over.json.error.details[0].field, "guestCount");
  assert.equal((await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ guestCount: 100 }) })).status, 201);
  assert.equal(
    (await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ listingId: listings.noCapacity, guestCount: 4000 }) })).status,
    201
  );
});

test("one open request per customer, listing and date; a cancelled one can be requested again", async () => {
  const eventDate = freshDay();
  const first = await book(acc.customerA.token, { eventDate });
  const dup = await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ eventDate }) });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.error.details.duplicate, true);
  assert.equal(dup.json.error.details.bookingId, first.id);

  // Another customer, or another date, is fine
  await book(acc.customerB.token, { eventDate });
  await book(acc.customerA.token, { eventDate: freshDay() });

  // Accepted is still open
  assert.equal((await accept(acc.providerP.token, first.id)).status, 200);
  assert.equal((await call("POST", "/bookings", { token: acc.customerA.token, body: bookingBody({ eventDate }) })).status, 409);
  // After cancelling, a new request for the same date is allowed
  assert.equal((await cancel(acc.customerA.token, first.id)).status, 200);
  await book(acc.customerA.token, { eventDate });
});

test("concurrent identical requests create exactly one booking", async () => {
  const customer = await register("customer-race");
  const eventDate = freshDay();
  const results = await Promise.all(
    Array.from({ length: 6 }, () => call("POST", "/bookings", { token: customer.token, body: bookingBody({ eventDate }) }))
  );
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409, 409, 409]);
  assert.equal(await prisma.bookingRequest.count({ where: { customerId: customer.id } }), 1);
});

test(`a customer can have at most ${MAX_PENDING_PER_CUSTOMER} pending requests`, async () => {
  const customer = await register("customer-limit");
  for (let i = 0; i < MAX_PENDING_PER_CUSTOMER; i++) await book(customer.token, { eventDate: freshDay() });
  const extra = await call("POST", "/bookings", { token: customer.token, body: bookingBody({ eventDate: freshDay() }) });
  assert.equal(extra.status, 409);
  assert.equal(extra.json.error.details.limit, MAX_PENDING_PER_CUSTOMER);
  assert.equal(await prisma.bookingRequest.count({ where: { customerId: customer.id } }), MAX_PENDING_PER_CUSTOMER);
});

// ---------------------------------------------------------------------------
// Reading: ownership and privacy
// ---------------------------------------------------------------------------

test("customers see only their own requests, with per-status counts and pagination", async () => {
  const customer = await register("customer-list");
  const a = await book(customer.token);
  const b = await book(customer.token);
  const c = await book(customer.token, { listingId: listings.ofQ });
  await cancel(customer.token, b.id);
  const other = await book(acc.customerB.token);

  const list = await call("GET", "/bookings", { token: customer.token });
  assert.equal(list.status, 200);
  assert.deepEqual(list.json.data.bookings.map((x) => x.id).sort(), [a.id, b.id, c.id].sort());
  assert.deepEqual(list.json.meta.counts, { PENDING: 2, ACCEPTED: 0, DECLINED: 0, CANCELLED: 1 });
  assert.equal(list.json.meta.total, 3);

  const cancelled = await call("GET", "/bookings?status=CANCELLED", { token: customer.token });
  assert.deepEqual(cancelled.json.data.bookings.map((x) => x.id), [b.id]);
  const page = await call("GET", "/bookings?limit=2&page=2", { token: customer.token });
  assert.deepEqual({ ...page.json.meta, counts: undefined }, { page: 2, limit: 2, total: 3, totalPages: 2, counts: undefined });
  assert.equal(page.json.data.bookings.length, 1);
  assert.equal((await call("GET", "/bookings?status=WHATEVER", { token: customer.token })).status, 400);

  // Someone else's request is 404, for reading and cancelling
  assert.equal((await call("GET", `/bookings/${other.id}`, { token: customer.token })).status, 404);
  assert.equal((await cancel(customer.token, other.id)).status, 404);
  assert.equal((await dbBooking(other.id)).status, "PENDING");
  assert.equal((await call("GET", `/bookings/${a.id}`, { token: customer.token })).json.data.booking.id, a.id);
});

test("providers see only requests for their own listings, without the customer's email", async () => {
  const customer = await register("customer-privacy");
  const forP = await book(customer.token);
  const forQ = await book(customer.token, { listingId: listings.ofQ });

  const listP = await call("GET", "/provider/bookings?limit=50", { token: acc.providerP.token });
  assert.equal(listP.status, 200);
  const idsP = listP.json.data.bookings.map((x) => x.id);
  assert.ok(idsP.includes(forP.id));
  assert.ok(!idsP.includes(forQ.id));
  const listQ = await call("GET", "/provider/bookings?limit=50", { token: acc.providerQ.token });
  assert.ok(listQ.json.data.bookings.every((x) => x.listing.id === listings.ofQ));

  const detail = await call("GET", `/provider/bookings/${forP.id}`, { token: acc.providerP.token });
  assert.equal(detail.status, 200);
  const d = detail.json.data.booking;
  assert.deepEqual(d.customer, { name: "Test customer-privacy" });
  assert.equal(d.contactPhone, "+962 79 111 2222");
  assert.equal(d.canAccept, true);
  assert.equal(d.canDecline, true);
  for (const res of [detail, listP]) {
    const raw = JSON.stringify(res.json);
    assert.ok(!raw.includes(customer.email), "no customer email");
    assert.ok(!raw.includes(customer.id), "no customer user id");
    assert.ok(!raw.includes("passwordHash"));
  }
  // The other provider cannot read, accept or decline it
  assert.equal((await call("GET", `/provider/bookings/${forP.id}`, { token: acc.providerQ.token })).status, 404);
  assert.equal((await accept(acc.providerQ.token, forP.id)).status, 404);
  assert.equal((await decline(acc.providerQ.token, forP.id)).status, 404);
  assert.equal((await dbBooking(forP.id)).status, "PENDING");
});

// ---------------------------------------------------------------------------
// Status transitions
// ---------------------------------------------------------------------------

test("provider accepts a pending request; an accepted request can only be cancelled by the customer", async () => {
  const b = await book(acc.customerA.token);
  const res = await accept(acc.providerP.token, b.id, { response: "  See you there!  " });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.data.booking.status, "ACCEPTED");
  assert.equal(res.json.data.booking.providerResponse, "See you there!");
  assert.ok(res.json.data.booking.respondedAt);
  assert.equal(res.json.data.booking.canAccept, false);

  for (const again of [await accept(acc.providerP.token, b.id), await decline(acc.providerP.token, b.id)]) {
    assert.equal(again.status, 409);
    assert.equal(again.json.error.details.status, "ACCEPTED");
  }

  const customerView = await call("GET", `/bookings/${b.id}`, { token: acc.customerA.token });
  assert.equal(customerView.json.data.booking.providerResponse, "See you there!");
  assert.equal(customerView.json.data.booking.canCancel, true);

  const cancelled = await cancel(acc.customerA.token, b.id);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.json.data.booking.status, "CANCELLED");
  assert.ok(cancelled.json.data.booking.cancelledAt);
  assert.equal(cancelled.json.data.booking.canCancel, false);

  const again = await cancel(acc.customerA.token, b.id);
  assert.equal(again.status, 409);
  assert.equal(again.json.error.details.status, "CANCELLED");
  assert.equal((await accept(acc.providerP.token, b.id)).status, 409);
});

test("provider declines a pending request; declined is final", async () => {
  const b = await book(acc.customerA.token);
  const res = await decline(acc.providerP.token, b.id, { response: "Fully booked that day, sorry." });
  assert.equal(res.status, 200);
  assert.equal(res.json.data.booking.status, "DECLINED");
  assert.equal(res.json.data.booking.providerResponse, "Fully booked that day, sorry.");

  assert.equal((await accept(acc.providerP.token, b.id)).json.error.details.status, "DECLINED");
  assert.equal((await decline(acc.providerP.token, b.id)).status, 409);
  const c = await cancel(acc.customerA.token, b.id);
  assert.equal(c.status, 409);
  assert.equal(c.json.error.details.status, "DECLINED");
  assert.equal((await dbBooking(b.id)).status, "DECLINED");
});

test("a customer cancels a pending request; the provider can no longer answer it", async () => {
  const b = await book(acc.customerA.token);
  assert.equal((await cancel(acc.customerA.token, b.id)).status, 200);
  assert.equal((await accept(acc.providerP.token, b.id)).status, 409);
  assert.equal((await decline(acc.providerP.token, b.id)).status, 409);
  assert.equal((await dbBooking(b.id)).status, "CANCELLED");
});

test("provider replies are validated; status or ownership sent in the body is ignored", async () => {
  const b = await book(acc.customerA.token);
  const long = await accept(acc.providerP.token, b.id, { response: "x".repeat(1001) });
  assert.equal(long.status, 400);
  assert.equal(long.json.error.details[0].field, "response");
  assert.equal((await dbBooking(b.id)).status, "PENDING");

  const res = await decline(acc.providerP.token, b.id, { status: "ACCEPTED", customerId: acc.customerB.id, response: "" });
  assert.equal(res.status, 200);
  const row = await dbBooking(b.id);
  assert.equal(row.status, "DECLINED");
  assert.equal(row.customerId, acc.customerA.id);
  assert.equal(row.providerResponse, null);
});

test("a request whose event date has passed can be declined but not accepted", async () => {
  const b = await book(acc.customerA.token);
  await prisma.bookingRequest.update({ where: { id: b.id }, data: { eventDate: new Date(`${day(-2)}T00:00:00.000Z`) } });
  const view = await call("GET", `/provider/bookings/${b.id}`, { token: acc.providerP.token });
  assert.equal(view.json.data.booking.canAccept, false);
  const res = await accept(acc.providerP.token, b.id);
  assert.equal(res.status, 409);
  assert.equal(res.json.error.details.reason, "DATE_PASSED");
  assert.equal((await decline(acc.providerP.token, b.id)).status, 200);
});

// ---------------------------------------------------------------------------
// Concurrency
// ---------------------------------------------------------------------------

test("concurrent accept and decline: exactly one wins and the stored status matches it", async () => {
  for (let round = 0; round < 3; round++) {
    const b = await book(acc.customerA.token);
    const [a, d] = await Promise.all([accept(acc.providerP.token, b.id), decline(acc.providerP.token, b.id)]);
    const winners = [a, d].filter((r) => r.status === 200);
    assert.equal(winners.length, 1, `round ${round}: ${a.status}/${d.status}`);
    assert.equal([a, d].filter((r) => r.status === 409).length, 1);
    assert.equal((await dbBooking(b.id)).status, winners[0].json.data.booking.status);
  }
});

test("concurrent customer cancel and provider accept never leave an impossible state", async () => {
  for (let round = 0; round < 3; round++) {
    const b = await book(acc.customerA.token);
    const [c, a] = await Promise.all([cancel(acc.customerA.token, b.id), accept(acc.providerP.token, b.id)]);
    const row = await dbBooking(b.id);
    if (a.status === 200) {
      // Accepted first; the cancel then either cancelled the accepted request or lost the race
      assert.ok(c.status === 200 ? row.status === "CANCELLED" : row.status === "ACCEPTED", `round ${round}`);
    } else {
      assert.equal(a.status, 409);
      assert.equal(c.status, 200);
      assert.equal(row.status, "CANCELLED");
    }
  }
});

test("repeated parallel accepts succeed once", async () => {
  const b = await book(acc.customerA.token);
  const results = await Promise.all(Array.from({ length: 5 }, () => accept(acc.providerP.token, b.id)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409, 409, 409]);
});

// ---------------------------------------------------------------------------
// Data integrity
// ---------------------------------------------------------------------------

test("booking history survives listing deletion; the deleted listing's requests can only be declined", async () => {
  const listingId = await makeListing(acc.providerP.token, { titleEn: "Soon Deleted Hall", titleAr: "قاعة ستحذف" }, "APPROVED");
  const pending = await book(acc.customerA.token, { listingId });
  const accepted = await book(acc.customerB.token, { listingId });
  assert.equal((await accept(acc.providerP.token, accepted.id)).status, 200);

  assert.equal((await call("DELETE", `/provider/listings/${listingId}`, { token: acc.providerP.token })).status, 204);
  assert.equal(await prisma.listing.count({ where: { id: listingId } }), 0);

  for (const id of [pending.id, accepted.id]) {
    const row = await dbBooking(id);
    assert.ok(row, "request kept");
    assert.equal(row.listingId, null);
    assert.equal(row.listingTitleEn, "Soon Deleted Hall");
    assert.ok(row.providerProfileId, "still linked to the provider");
  }
  const customerView = (await call("GET", `/bookings/${pending.id}`, { token: acc.customerA.token })).json.data.booking;
  assert.deepEqual(customerView.listing, { id: null, titleEn: "Soon Deleted Hall", titleAr: "قاعة ستحذف", isPublic: false, isDeleted: true });
  assert.equal(customerView.provider.businessName, "Booking Biz P");

  const providerView = (await call("GET", `/provider/bookings/${pending.id}`, { token: acc.providerP.token })).json.data.booking;
  assert.equal(providerView.listing.isDeleted, true);
  assert.equal(providerView.canAccept, false);
  const acc409 = await accept(acc.providerP.token, pending.id);
  assert.equal(acc409.status, 409);
  assert.equal(acc409.json.error.details.reason, "LISTING_DELETED");
  assert.equal((await decline(acc.providerP.token, pending.id)).status, 200);
  // The customer can still cancel the accepted one
  assert.equal((await cancel(acc.customerB.token, accepted.id)).status, 200);
});

test("pausing or unpublishing a listing keeps existing requests but blocks new ones", async () => {
  const listingId = await makeListing(acc.providerP.token, { titleEn: "Pause Me Hall" }, "APPROVED");
  const b = await book(acc.customerA.token, { listingId });
  await prisma.listing.update({ where: { id: listingId }, data: { isAvailable: false } });

  const view = (await call("GET", `/bookings/${b.id}`, { token: acc.customerA.token })).json.data.booking;
  assert.equal(view.listing.isPublic, false);
  assert.equal(view.listing.isDeleted, false);
  assert.equal((await call("POST", "/bookings", { token: acc.customerB.token, body: bookingBody({ listingId }) })).status, 404);
  // The provider can still answer the existing request
  assert.equal((await accept(acc.providerP.token, b.id)).status, 200);
});

test("deleting a provider account keeps the customer's history; deleting a customer removes theirs", async () => {
  const provider = await register("provider-gone", { accountType: "provider", businessName: "Gone Events" });
  const listingId = await makeListing(provider.token, { titleEn: "Gone Hall" }, "APPROVED");
  const customer = await register("customer-gone");
  const kept = await book(acc.customerA.token, { listingId });
  const removed = await book(customer.token, { listingId: listings.approved });

  await prisma.user.delete({ where: { id: provider.id } });
  const row = await dbBooking(kept.id);
  assert.equal(row.listingId, null);
  assert.equal(row.providerProfileId, null);
  const view = (await call("GET", `/bookings/${kept.id}`, { token: acc.customerA.token })).json.data.booking;
  assert.equal(view.provider.businessName, "Gone Events");
  assert.equal(view.listing.titleEn, "Gone Hall");
  assert.equal((await cancel(acc.customerA.token, kept.id)).status, 200);

  await prisma.user.delete({ where: { id: customer.id } });
  assert.equal(await dbBooking(removed.id), null);
});

test("the database refuses a non-positive guest count even outside the API", async () => {
  const b = await book(acc.customerA.token);
  await assert.rejects(prisma.bookingRequest.update({ where: { id: b.id }, data: { guestCount: 0 } }));
  assert.equal((await dbBooking(b.id)).guestCount, 50);
});

test("booking endpoints never change listings", async () => {
  const before = await prisma.listing.findUnique({ where: { id: listings.approved } });
  const b = await book(acc.customerB.token);
  await accept(acc.providerP.token, b.id);
  await cancel(acc.customerB.token, b.id);
  const afterRow = await prisma.listing.findUnique({ where: { id: listings.approved } });
  assert.deepEqual(afterRow, before);
});
