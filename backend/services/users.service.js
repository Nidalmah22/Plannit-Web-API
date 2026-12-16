// services/users.service.js
// Profile and password logic for the logged-in user. No req/res here: only data in, data out.

const bcrypt = require("bcryptjs");
const { prisma } = require("../lib/prisma");
const { ApiError } = require("../utils/ApiError");
const { publicUserSelect, buildAuthResult, SALT_ROUNDS } = require("./auth.service");

/**
 * PATCH /api/users/me
 * @param {{ name?: string, phone?: string|null, city?: string|null }} data - already validated
 */
async function updateProfile(userId, data) {
  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: publicUserSelect,
  });
  return { user };
}

/**
 * PATCH /api/users/me/password
 * - Verifies the current password with bcrypt.
 * - Rejects a new password equal to the current one.
 * - Stores a new bcrypt hash and atomically increments tokenVersion, so requireAuth rejects
 *   every token issued before the change (all other devices are signed out), no matter how
 *   close in time it was issued: the check compares versions, not timestamps.
 * - Returns a fresh token carrying the new version, so the device that made the change stays signed in.
 *
 * A wrong current password is reported as 400 VALIDATION_ERROR on "currentPassword", not 401:
 * the frontend treats any 401 as "session expired" and would log the user out.
 */
async function changePassword(userId, { currentPassword, newPassword }) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!existing) {
    throw ApiError.unauthorized("Account no longer exists");
  }

  const currentMatches = await bcrypt.compare(currentPassword, existing.passwordHash);
  if (!currentMatches) {
    throw ApiError.validation(
      [{ location: "body", field: "currentPassword", message: "Current password is incorrect" }],
      "Current password is incorrect"
    );
  }

  const sameAsCurrent = await bcrypt.compare(newPassword, existing.passwordHash);
  if (sameAsCurrent) {
    throw ApiError.validation(
      [{ location: "body", field: "newPassword", message: "New password must be different from the current password" }],
      "New password must be different from the current password"
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash,
      passwordChangedAt: new Date(),
      tokenVersion: { increment: 1 },
    },
    select: { ...publicUserSelect, tokenVersion: true },
  });

  const { tokenVersion, ...user } = updated;
  return buildAuthResult(user, tokenVersion);
}

module.exports = { updateProfile, changePassword };
