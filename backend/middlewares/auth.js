// middlewares/auth.js
// Protects routes: requires a valid "Authorization: Bearer <token>" header.
// On success, sets req.user = { id, role } for controllers to use.
// The role is read from the database on every request (never from the token or the client),
// so a role change takes effect immediately on the user's existing tokens.
// A blocked (suspended) account is refused on every request with 403 ACCOUNT_BLOCKED, also read
// from the database each time, so blocking takes effect immediately.
//
// Usage: router.get("/something", requireAuth, controller)
//        router.get("/admin-only", requireAuth, requireRole("ADMIN"), controller)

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
    select: { id: true, tokenVersion: true, role: true, isBlocked: true },
  });
  if (!user) {
    throw ApiError.unauthorized("Account no longer exists");
  }

  if (user.isBlocked) {
    throw ApiError.accountBlocked();
  }

  // Tokens issued before the last password change carry an older version and are no longer valid.
  // (Compared by version, not by time, so tokens from the same second/millisecond are also caught.)
  if (tokenVersion !== user.tokenVersion) {
    throw ApiError.unauthorized("Your session has expired, please log in again");
  }

  req.user = { id: user.id, role: user.role };
  return next();
}

// Every role the database knows about (must match enum Role in prisma/schema.prisma)
const ROLES = Object.freeze(["CUSTOMER", "PROVIDER", "ADMIN"]);

/**
 * Allows the request only if the signed-in user has one of the given roles.
 * Must come AFTER requireAuth. Responds 401 if nobody is signed in and 403 if the role is
 * not allowed (403 does not log the user out on the frontend, unlike 401).
 *
 * A typo such as requireRole("ADMN") throws when the routes load, instead of silently
 * locking everyone out (or in) at runtime.
 *
 * @param {...("CUSTOMER"|"PROVIDER"|"ADMIN")} allowedRoles
 */
function requireRole(...allowedRoles) {
  if (allowedRoles.length === 0) {
    throw new Error("requireRole() needs at least one role");
  }
  const unknown = allowedRoles.filter((role) => !ROLES.includes(role));
  if (unknown.length > 0) {
    throw new Error(`requireRole() got unknown role(s): ${unknown.join(", ")}`);
  }
  const allowed = new Set(allowedRoles);

  return function roleGuard(req, res, next) {
    if (!req.user?.id) {
      throw ApiError.unauthorized("Authentication required");
    }
    if (!allowed.has(req.user.role)) {
      throw ApiError.forbidden("You do not have permission to access this resource");
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole, ROLES };