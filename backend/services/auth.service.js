// services/auth.service.js
// Business logic for authentication. No req/res here: only data in, data out.
// Input arrives already validated and normalized (email lower-cased) by the validators.

const bcrypt = require("bcryptjs");
const config = require("../config/env");
const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { signAccessToken } = require("../utils/jwt");

// bcrypt cost factor: 12 is a good balance of security and speed (~250ms per hash).
const SALT_ROUNDS = 12;

// Fields that are safe to send to the frontend. passwordHash is NEVER included.
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  city: true,
  // The real, database-backed role (CUSTOMER | PROVIDER | ADMIN)
  role: true,
  createdAt: true,
  updatedAt: true,
};

// Registration may only create these roles. The validator limits accountType to
// "customer" | "provider"; this map is the only place it becomes a role.
// ADMIN is deliberately not reachable from here.
const ROLE_BY_ACCOUNT_TYPE = Object.freeze({
  customer: "CUSTOMER",
  provider: "PROVIDER",
});

// Same message for "no such email" and "wrong password",
// so attackers can't discover which emails are registered.
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

// When the email doesn't exist, we still run one bcrypt comparison against this
// dummy hash, so both failure cases take about the same time (prevents timing attacks).
let dummyHashPromise = null;
function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash("plannit-dummy-password-for-timing", SALT_ROUNDS);
  }
  return dummyHashPromise;
}

// tokenVersion is NOT part of the public user; it only goes into the token.
function buildAuthResult(user, tokenVersion = 0) {
  return {
    user,
    token: signAccessToken(user.id, tokenVersion),
    tokenType: "Bearer",
    expiresIn: config.jwt.expiresIn,
  };
}

/**
 * Register a new user.
 * @param {{ name: string, email: string, password: string, accountType?: "customer"|"provider" }} input
 * @returns {{ user, token, tokenType, expiresIn }}
 */
async function register({ name, email, password, accountType = "customer" }) {
  // Defence in depth: even if validation were bypassed, only these two roles can be created.
  const role = Object.hasOwn(ROLE_BY_ACCOUNT_TYPE, accountType)
    ? ROLE_BY_ACCOUNT_TYPE[accountType]
    : null;
  if (!role) {
    throw ApiError.validation(
      [{ location: "body", field: "accountType", message: "Account type must be either customer or provider" }],
      "Account type must be either customer or provider"
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw ApiError.conflict("An account with this email already exists", { fields: ["email"] });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // If two requests register the same email at the same moment, the database's
  // unique constraint rejects the second (P2002), and errorHandler returns 409.
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
    select: publicUserSelect,
  });

  return buildAuthResult(user);
}

/**
 * Log a user in.
 * @param {{ email: string, password: string }} input
 * @returns {{ user, token, tokenType, expiresIn }}
 */
async function login({ email, password }) {
  const userWithHash = await prisma.user.findUnique({
    where: { email },
    select: { ...publicUserSelect, passwordHash: true, tokenVersion: true },
  });

  if (!userWithHash) {
    await bcrypt.compare(password, await getDummyHash());
    throw ApiError.unauthorized(INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, userWithHash.passwordHash);
  if (!passwordMatches) {
    throw ApiError.unauthorized(INVALID_CREDENTIALS_MESSAGE);
  }

  // Remove the hash and token version before returning the user
  const { passwordHash, tokenVersion, ...user } = userWithHash;
  return buildAuthResult(user, tokenVersion);
}

/**
 * Get the public profile of a user by id (used by GET /api/auth/me in Step A6).
 */
async function getUserById(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    // The token was valid, but the account no longer exists
    throw ApiError.unauthorized("Account no longer exists");
  }

  return user;
}

module.exports = {
  register,
  login,
  getUserById,
  publicUserSelect,
  // reused by services/users.service.js (change password)
  buildAuthResult,
  SALT_ROUNDS,
};