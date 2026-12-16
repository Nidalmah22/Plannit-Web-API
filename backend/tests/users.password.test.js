// tests/users.password.test.js
// Integration tests for profile updates and password changes (Phase 9).
// Runs the real Express app on a random port against the database in .env,
// using a throwaway user that is deleted afterwards.
// Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const app = require("../app");
const { prisma } = require("../lib/prisma");
const { signAccessToken } = require("../utils/jwt");

const PASSWORD_1 = "TestPass123";
const PASSWORD_2 = "NewerPass456";
const PASSWORD_3 = "ThirdPass789";
const email = `password-test-${Date.now()}-${process.pid}@example.test`;

let server;
let baseUrl;
let userId;

async function call(method, path, { body, token } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const iatOf = (token) => jwt.decode(token).iat;

// Signs a token exactly like utils/jwt.js, but with an explicit "iat" (issued-at, in seconds)
function signWithIssuedAt(userId, tokenVersion, iat) {
  return jwt.sign({ ver: tokenVersion, iat }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: 60,
    subject: userId,
    issuer: "plannit-api",
    audience: "plannit-app",
  });
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const res = await call("POST", "/auth/register", {
    body: { name: "Password Test", email, password: PASSWORD_1 },
  });
  assert.equal(res.status, 201);
  userId = res.json.data.user.id;
});

after(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

test("profile update saves name/phone/city and never exposes secrets", async () => {
  const login = await call("POST", "/auth/login", { body: { email, password: PASSWORD_1 } });
  const token = login.json.data.token;

  const res = await call("PATCH", "/users/me", {
    token,
    body: { name: "  Updated Name ", phone: "+962 7 9000 0000", city: "Amman", email: "other@example.test" },
  });
  assert.equal(res.status, 200);
  const user = res.json.data.user;
  assert.equal(user.name, "Updated Name");
  assert.equal(user.phone, "+962 7 9000 0000");
  assert.equal(user.city, "Amman");
  assert.equal(user.email, email, "email must not change through the profile endpoint");
  assert.ok(!("passwordHash" in user));
  assert.ok(!("tokenVersion" in user));
});

test("existing sessions (tokens without a version claim) keep working before any password change", async () => {
  const legacy = jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: 60,
    subject: userId,
    issuer: "plannit-api",
    audience: "plannit-app",
  });
  assert.equal((await call("GET", "/auth/me", { token: legacy })).status, 200);
});

test("wrong current password is a 400 (not 401) and keeps the session", async () => {
  const login = await call("POST", "/auth/login", { body: { email, password: PASSWORD_1 } });
  const token = login.json.data.token;

  const res = await call("PATCH", "/users/me/password", {
    token,
    body: { currentPassword: "WrongPass999", newPassword: PASSWORD_2 },
  });
  assert.equal(res.status, 400);
  assert.equal(res.json.error.details[0].field, "currentPassword");

  const same = await call("PATCH", "/users/me/password", {
    token,
    body: { currentPassword: PASSWORD_1, newPassword: PASSWORD_1 },
  });
  assert.equal(same.status, 400);
  assert.equal(same.json.error.details[0].field, "newPassword");

  assert.equal((await call("GET", "/auth/me", { token })).status, 200);
});

// Regression: tokens issued in the SAME second as the password change must also be rejected.
// One password change needs three bcrypt operations (~1 s), so two real tokens rarely share a second.
// To make this deterministic, the "old" token is signed with the PRE-change version and exactly the
// same "iat" second as the fresh token: precisely a token issued in that second, just before the change.
// (The previous timestamp-based check accepted such a token.)
test("old token from the same second as the password change is rejected; fresh token works", async () => {
  const { tokenVersion: versionBefore } = await prisma.user.findUnique({
    where: { id: userId },
    select: { tokenVersion: true },
  });
  const oldToken = signAccessToken(userId, versionBefore);

  const change = await call("PATCH", "/users/me/password", {
    token: oldToken,
    body: { currentPassword: PASSWORD_1, newPassword: PASSWORD_2 },
  });
  assert.equal(change.status, 200);
  const newToken = change.json.data.token;

  // An old-version token issued in the very same second as the fresh token
  const sameSecondOldToken = signWithIssuedAt(userId, versionBefore, iatOf(newToken));
  assert.equal(iatOf(sameSecondOldToken), iatOf(newToken), "both tokens share the same issued-at second");

  const sameSecondRes = await call("GET", "/auth/me", { token: sameSecondOldToken });
  assert.equal(sameSecondRes.status, 401, "old token from the same second must be rejected");

  const oldRes = await call("GET", "/auth/me", { token: oldToken });
  assert.equal(oldRes.status, 401, "token created before the change must be rejected");

  const newRes = await call("GET", "/auth/me", { token: newToken });
  assert.equal(newRes.status, 200, "fresh token must be valid immediately");

  // Return the account to PASSWORD_1 for the next test
  const back = await call("PATCH", "/users/me/password", {
    token: newToken,
    body: { currentPassword: PASSWORD_2, newPassword: PASSWORD_1 },
  });
  assert.equal(back.status, 200);
});

test("password change signs out other sessions and keeps this one", async () => {
  const deviceA = (await call("POST", "/auth/login", { body: { email, password: PASSWORD_1 } })).json.data.token;
  const deviceB = (await call("POST", "/auth/login", { body: { email, password: PASSWORD_1 } })).json.data.token;

  const change = await call("PATCH", "/users/me/password", {
    token: deviceA,
    body: { currentPassword: PASSWORD_1, newPassword: PASSWORD_3 },
  });
  assert.equal(change.status, 200);
  const fresh = change.json.data.token;

  assert.equal((await call("GET", "/auth/me", { token: deviceA })).status, 401);
  assert.equal((await call("GET", "/auth/me", { token: deviceB })).status, 401);
  assert.equal((await call("GET", "/auth/me", { token: fresh })).status, 200);
  assert.equal((await call("GET", "/dashboard", { token: fresh })).status, 200);

  assert.equal((await call("POST", "/auth/login", { body: { email, password: PASSWORD_1 } })).status, 401);
  const relogin = await call("POST", "/auth/login", { body: { email, password: PASSWORD_3 } });
  assert.equal(relogin.status, 200);
  assert.equal((await call("GET", "/auth/me", { token: relogin.json.data.token })).status, 200);

  const row = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  assert.match(row.passwordHash, /^\$2[aby]\$12\$/, "bcrypt with the existing cost factor (12)");
});

test("tokens without a version claim are rejected once the password has changed", async () => {
  const { tokenVersion } = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true } });
  assert.ok(tokenVersion > 0, "earlier tests changed the password");
  const legacy = jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: 60,
    subject: userId,
    issuer: "plannit-api",
    audience: "plannit-app",
  });
  assert.equal((await call("GET", "/auth/me", { token: legacy })).status, 401);
});
