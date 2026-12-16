// middlewares/auth.js
// Protects routes: requires a valid "Authorization: Bearer <token>" header.
// On success, sets req.user = { id } for controllers to use.
//
// Usage: router.get("/something", requireAuth, controller)

const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { verifyAccessToken } = require("../utils/jwt");

function extractBearerToken(header) {
  if (typeof header !== "string") return null;

  // Expected format: "Bearer <token>" (the word "Bearer" is case-insensitive)
  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token || rest.length > 0) {
    return null;
  }
  return token;
}

async function requireAuth(req, res, next) {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw ApiError.unauthorized("Authentication required");
  }

  // Throws 401 if the token is invalid, tampered with, or expired
  const { userId, tokenVersion } = verifyAccessToken(token);

  // Make sure the account still exists (e.g. it wasn't deleted after the token was issued)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, tokenVersion: true },
  });
  if (!user) {
    throw ApiError.unauthorized("Account no longer exists");
  }

  // Tokens issued before the last password change carry an older version and are no longer valid.
  // (Compared by version, not by time, so tokens from the same second/millisecond are also caught.)
  if (tokenVersion !== user.tokenVersion) {
    throw ApiError.unauthorized("Your session has expired, please log in again");
  }

  req.user = { id: user.id };
  return next();
}

module.exports = { requireAuth };