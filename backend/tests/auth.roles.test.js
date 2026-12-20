// tests/auth.roles.test.js
// Integration tests for database-backed roles (Phase 1):
//   - role assignment at registration (customer by default, provider on request)
//   - the real role in every authenticated user response
//   - requireRole: 401 when signed out, 403 for the wrong role, role read from the database
//   - role escalation attempts (registration, profile update, forged token claims)
//
// Runs the real Express app on a random port against the database in .env, using throwaway
// users (emails under a unique prefix) that are all deleted afterwards.
// Run with: npm test

require("dotenv").config({ quiet: true });

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const app = require("../app");
const { prisma } = require("../lib/prisma");
const { requireAuth, requireRole, ROLES } = require("../middlewares/auth");
const errorHandler = require("../middlewares/errorHandler");

const PASSWORD = "RoleTest123";
const PREFIX = `roles-test-${Date.now()}-${process.pid}`;
let emailCounter = 0;
const nextEmail = (label) => `${PREFIX}-${label}-${++emailCounter}@example.test`;

let server;
let baseUrl;
let guardServer;
let guardUrl;

async function call(url, method, path, { body, token } = {}) {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const api = (method, path, options) => call(baseUrl, method, path, options);
const guard = (path, token) => call(guardUrl, "GET", path, { token });

async function register(label, extra = {}) {
  const email = nextEmail(label);
  const res = await api("POST", "/auth/register", {
    body: { name: "Role Test", email, password: PASSWORD, ...extra },
  });
  return { email, res };
}

async function registerOk(label, extra) {
  const { email, res } = await register(label, extra);
  assert.equal(res.status, 201, JSON.stringify(res.json));
  return { email, id: res.json.data.user.id, token: res.json.data.token, user: res.json.data.user };
}

const dbRole = async (id) => (await prisma.user.findUnique({ where: { id }, select: { role: true } })).role;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  // A tiny app that exercises the real requireAuth + requireRole middleware on test-only routes,
  // so no role-protected production route has to exist yet (those arrive in later phases).
  const guardApp = express();
  const ok = (req, res) => res.json({ success: true, data: { user: req.user } });
  guardApp.get("/admin-only", requireAuth, requireRole("ADMIN"), ok);
  guardApp.get("/provider-only", requireAuth, requireRole("PROVIDER"), ok);
  guardApp.get("/staff", requireAuth, requireRole("PROVIDER", "ADMIN"), ok);
  guardApp.get("/no-auth-first", requireRole("ADMIN"), ok); // misuse: requireRole without requireAuth
  guardApp.use(errorHandler);
  guardServer = guardApp.listen(0);
  await new Promise((resolve) => guardServer.once("listening", resolve));
  guardUrl = `http://127.0.0.1:${guardServer.address().port}`;
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => guardServer.close(resolve));
});

// ---------------------------------------------------------------------------
// Role assignment
// ---------------------------------------------------------------------------

test("the database defaults a new user to CUSTOMER (as for existing users after the migration)", async () => {
  const user = await prisma.user.create({
    data: { name: "Default Role", email: nextEmail("db-default"), passwordHash: "x" },
    select: { role: true },
  });
  assert.equal(user.role, "CUSTOMER");
});

test("registration without an account type creates a CUSTOMER, shown on register, login and /me", async () => {
  const { email, id, token, user } = await registerOk("customer");
  assert.equal(user.role, "CUSTOMER");
  assert.equal(await dbRole(id), "CUSTOMER");

  const me = await api("GET", "/auth/me", { token });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.user.role, "CUSTOMER");

  const login = await api("POST", "/auth/login", { body: { email, password: PASSWORD } });
  assert.equal(login.status, 200);
  assert.equal(login.json.data.user.role, "CUSTOMER");
  assert.equal("passwordHash" in login.json.data.user, false);
  assert.equal("tokenVersion" in login.json.data.user, false);
});

test("registration with accountType 'customer' creates a CUSTOMER", async () => {
  const { id, user } = await registerOk("customer-explicit", { accountType: "customer" });
  assert.equal(user.role, "CUSTOMER");
  assert.equal(await dbRole(id), "CUSTOMER");
});

test("provider registration stores a real PROVIDER role in the database", async () => {
  const { email, id, token, user } = await registerOk("provider", { accountType: "provider" });
  assert.equal(user.role, "PROVIDER");
  assert.equal(await dbRole(id), "PROVIDER");

  const me = await api("GET", "/auth/me", { token });
  assert.equal(me.json.data.user.role, "PROVIDER");

  const login = await api("POST", "/auth/login", { body: { email, password: PASSWORD } });
  assert.equal(login.json.data.user.role, "PROVIDER");
});

test("profile update and password change keep and return the real role", async () => {
  const { id, token } = await registerOk("provider-profile", { accountType: "provider" });

  const profile = await api("PATCH", "/users/me", { token, body: { city: "Irbid" } });
  assert.equal(profile.status, 200);
  assert.equal(profile.json.data.user.role, "PROVIDER");

  const changed = await api("PATCH", "/users/me/password", {
    token,
    body: { currentPassword: PASSWORD, newPassword: "RoleTest456" },
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.json.data.user.role, "PROVIDER");
  assert.equal(await dbRole(id), "PROVIDER");
});

// ---------------------------------------------------------------------------
// Role escalation attempts
// ---------------------------------------------------------------------------

test("registration ignores role/isAdmin fields in the body: still CUSTOMER", async () => {
  const { id, user } = await registerOk("escalate-role-field", {
    role: "ADMIN",
    roles: ["ADMIN"],
    isAdmin: true,
  });
  assert.equal(user.role, "CUSTOMER");
  assert.equal(await dbRole(id), "CUSTOMER");
});

test("registration with role ADMIN plus accountType provider gives PROVIDER, never ADMIN", async () => {
  const { id, user } = await registerOk("escalate-provider", { accountType: "provider", role: "ADMIN" });
  assert.equal(user.role, "PROVIDER");
  assert.equal(await dbRole(id), "PROVIDER");
});

test("registration with accountType admin/ADMIN is rejected with 400 and creates no account", async () => {
  for (const accountType of ["admin", "ADMIN", "PROVIDER", ""]) {
    const { email, res } = await register(`escalate-type-${accountType || "empty"}`, { accountType });
    assert.equal(res.status, 400, `accountType=${JSON.stringify(accountType)}`);
    assert.equal(res.json.error.code, "VALIDATION_ERROR");
    assert.ok(res.json.error.details.some((d) => d.field === "accountType"));
    assert.equal(await prisma.user.count({ where: { email } }), 0);
  }
});

test("profile update cannot change the role (with or without other fields)", async () => {
  const { id, token } = await registerOk("escalate-profile");

  const withName = await api("PATCH", "/users/me", {
    token,
    body: { name: "Still Customer", role: "ADMIN", accountType: "provider" },
  });
  assert.equal(withName.status, 200);
  assert.equal(withName.json.data.user.name, "Still Customer");
  assert.equal(withName.json.data.user.role, "CUSTOMER");

  // Only forbidden fields: nothing valid to update -> 400, role untouched
  const onlyRole = await api("PATCH", "/users/me", { token, body: { role: "ADMIN" } });
  assert.equal(onlyRole.status, 400);

  assert.equal(await dbRole(id), "CUSTOMER");
});

test("a role claim inside the token is ignored: the role always comes from the database", async () => {
  const { id } = await registerOk("escalate-token");

  // Same signing setup as utils/jwt.js, plus a forged "role" claim
  const forged = jwt.sign({ ver: 0, role: "ADMIN" }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: 60,
    subject: id,
    issuer: "plannit-api",
    audience: "plannit-app",
  });

  const res = await guard("/admin-only", forged);
  assert.equal(res.status, 403);
  assert.equal(res.json.error.code, "FORBIDDEN");

  const me = await api("GET", "/auth/me", { token: forged });
  assert.equal(me.json.data.user.role, "CUSTOMER");
});

// ---------------------------------------------------------------------------
// Authorization middleware (requireRole)
// ---------------------------------------------------------------------------

test("role-protected routes return 401 without a valid token", async () => {
  for (const path of ["/admin-only", "/provider-only", "/staff"]) {
    const none = await guard(path);
    assert.equal(none.status, 401, path);
    assert.equal(none.json.error.code, "UNAUTHORIZED");

    const garbage = await guard(path, "not-a-real-token");
    assert.equal(garbage.status, 401, path);
  }

  // requireRole used without requireAuth still refuses (401), never lets the request through
  const misuse = await guard("/no-auth-first");
  assert.equal(misuse.status, 401);
});

test("customers get 403 on provider and admin routes", async () => {
  const { token } = await registerOk("guard-customer");
  for (const path of ["/admin-only", "/provider-only", "/staff"]) {
    const res = await guard(path, token);
    assert.equal(res.status, 403, path);
    assert.equal(res.json.success, false);
    assert.equal(res.json.error.code, "FORBIDDEN");
  }
});

test("providers reach provider routes but get 403 on admin routes", async () => {
  const { id, token } = await registerOk("guard-provider", { accountType: "provider" });

  const provider = await guard("/provider-only", token);
  assert.equal(provider.status, 200);
  assert.deepEqual(provider.json.data.user, { id, role: "PROVIDER" });

  assert.equal((await guard("/staff", token)).status, 200);
  assert.equal((await guard("/admin-only", token)).status, 403);
});

test("an admin (granted in the database) reaches admin routes; roles are matched exactly", async () => {
  const { id, token } = await registerOk("guard-admin");
  // ADMIN can only be granted server-side; simulate that here directly in the database
  await prisma.user.update({ where: { id }, data: { role: "ADMIN" } });

  const admin = await guard("/admin-only", token);
  assert.equal(admin.status, 200);
  assert.equal(admin.json.data.user.role, "ADMIN");
  assert.equal((await guard("/staff", token)).status, 200);
  // No implicit hierarchy: a route that lists only PROVIDER does not admit ADMIN
  assert.equal((await guard("/provider-only", token)).status, 403);
});

test("a role change in the database applies immediately to existing tokens", async () => {
  const { id, token } = await registerOk("guard-demote", { accountType: "provider" });
  assert.equal((await guard("/provider-only", token)).status, 200);

  await prisma.user.update({ where: { id }, data: { role: "CUSTOMER" } });
  assert.equal((await guard("/provider-only", token)).status, 403);

  // Regular authenticated features keep working for the demoted user
  const me = await api("GET", "/auth/me", { token });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.user.role, "CUSTOMER");
  assert.equal((await api("GET", "/events", { token })).status, 200);
});

test("requireRole rejects invalid configuration when routes are defined", () => {
  assert.throws(() => requireRole(), /at least one role/);
  assert.throws(() => requireRole("ADMN"), /unknown role/);
  assert.throws(() => requireRole("admin"), /unknown role/);
  assert.deepEqual([...ROLES], ["CUSTOMER", "PROVIDER", "ADMIN"]);
});
