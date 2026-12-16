// utils/jwt.js
// Creates and verifies JWT access tokens (sent as "Authorization: Bearer <token>").

const jwt = require("jsonwebtoken");
const config = require("../config/env");
const { ApiError } = require("./ApiError");

// Fixed settings: verifying with an explicit algorithm prevents
// "algorithm confusion" attacks. Issuer/audience tie tokens to this app.
const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "plannit-api";
const JWT_AUDIENCE = "plannit-app";

// jsonwebtoken treats a number-only STRING (e.g. "3600") as milliseconds.
// We want plain numbers to mean seconds, so convert them to a real number.
function normalizeExpiresIn(value) {
  return /^\d+$/.test(value) ? Number(value) : value;
}

/**
 * Create an access token for a user.
 * Only the user id (as "sub") and the user's token version (as "ver") go inside.
 * Never put passwords, emails or other personal data in a token: anyone can read its payload.
 * "ver" must match User.tokenVersion; changing the password bumps it, rejecting all older tokens.
 */
function signAccessToken(userId, tokenVersion = 0) {
  return jwt.sign({ ver: tokenVersion }, config.jwt.secret, {
    algorithm: JWT_ALGORITHM,
    expiresIn: normalizeExpiresIn(config.jwt.expiresIn),
    subject: String(userId),
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/**
 * Verify a token and return { userId, tokenVersion, issuedAt, expiresAt }.
 * Tokens created before token versions existed have no "ver" claim and count as version 0.
 * Throws ApiError 401 if the token is invalid, tampered with, or expired.
 */
function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, config.jwt.secret, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (!payload || typeof payload.sub !== "string" || payload.sub.length === 0) {
      throw ApiError.unauthorized("Invalid authentication token");
    }

    return {
      userId: payload.sub,
      tokenVersion: payload.ver === undefined ? 0 : payload.ver,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized("Your session has expired, please log in again");
    }
    // Bad signature, malformed token, wrong issuer/audience, etc.
    throw ApiError.unauthorized("Invalid authentication token");
  }
}

module.exports = { signAccessToken, verifyAccessToken };