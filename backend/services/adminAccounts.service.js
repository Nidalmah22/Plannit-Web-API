// services/adminAccounts.service.js
// Account management by admins (Phase P6): block / unblock customer and provider accounts,
// change a role between CUSTOMER and PROVIDER, and the audit log of these actions.
// Only reachable through routes guarded by requireAuth + requireRole("ADMIN").
//
// Rules:
// - ADMIN accounts (including the acting admin) can never be blocked, unblocked or have their
//   role changed here, and no account can be made ADMIN: no self-lockout, no escalation.
// - Each action locks the target user row (SELECT ... FOR UPDATE) and writes its audit entry
//   in the same transaction: no action without its log entry, and no log entry for a failed
//   or refused action. Every action needs a reason.
// - Blocking sets isBlocked and bumps tokenVersion, so every existing token of the account is
//   rejected at once (requireAuth also refuses blocked accounts, and login does too).
//   A blocked provider's listings disappear from the marketplace (PUBLIC_LISTING_WHERE) but
//   are not changed, so unblocking restores them.
// - Role changes (also bump tokenVersion, so the user signs in again with the new role):
//     CUSTOMER -> PROVIDER: creates the provider profile if there is none (business name from
//       the request, or the account name, as at registration); an existing one is reused.
//     PROVIDER -> CUSTOMER: the profile and listings are kept (hidden from the marketplace
//       while the account is not a provider) so nothing is lost.
//   A change is refused (409) while it would strand open booking requests: as a customer the
//   user could no longer see or cancel requests they sent; as a provider they could no longer
//   answer requests they received.

const { prisma } = require("../lib/prisma");
const { ApiError, ERROR_CODES } = require("../utils/ApiError");

// 403 for an action on a protected account (an admin, or the acting admin), marked for the UI
const protectedAccount = (message) => new ApiError(403, ERROR_CODES.FORBIDDEN, message, { protected: true });
const { startOfTodayUtc } = require("../utils/dates");

const MANAGEABLE_ROLES = ["CUSTOMER", "PROVIDER"];

const accountSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isBlocked: true,
  blockedAt: true,
  blockedReason: true,
  providerProfile: { select: { id: true, businessName: true } },
};

const auditSelect = {
  id: true,
  action: true,
  reason: true,
  details: true,
  createdAt: true,
  actorId: true,
  actorName: true,
  actorEmail: true,
  targetUserId: true,
  targetName: true,
  targetEmail: true,
};

/** Locks and returns the target and the acting admin, enforcing the protection rules */
async function lockTarget(tx, actorId, targetUserId) {
  const locked = await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${targetUserId} FOR UPDATE`;
  if (locked.length === 0) throw ApiError.notFound("User not found");
  if (targetUserId === actorId) {
    throw protectedAccount("You cannot change your own account here");
  }
  const [target, actor] = await Promise.all([
    tx.user.findUnique({ where: { id: targetUserId }, select: accountSelect }),
    tx.user.findUnique({ where: { id: actorId }, select: { id: true, name: true, email: true, role: true } }),
  ]);
  if (!actor || actor.role !== "ADMIN") throw ApiError.forbidden("Only administrators can do this");
  if (target.role === "ADMIN") {
    throw protectedAccount("Administrator accounts cannot be blocked or changed");
  }
  return { target, actor };
}

function audit(tx, action, actor, target, reason, details) {
  return tx.adminAuditLog.create({
    data: {
      action,
      reason,
      details: details ?? undefined,
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
      targetUserId: target.id,
      targetName: target.name,
      targetEmail: target.email,
    },
  });
}

const accountView = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  isBlocked: user.isBlocked,
  blockedAt: user.blockedAt,
  blockedReason: user.blockedReason,
  providerProfile: user.providerProfile,
});

/** POST /api/admin/users/:userId/block { reason } */
async function blockUser(actorId, userId, reason) {
  return prisma.$transaction(async (tx) => {
    const { target, actor } = await lockTarget(tx, actorId, userId);
    if (target.isBlocked) throw ApiError.conflict("This account is already blocked", { isBlocked: true });
    const updated = await tx.user.update({
      where: { id: userId },
      // tokenVersion + 1: every token issued so far stops working immediately
      data: { isBlocked: true, blockedAt: new Date(), blockedReason: reason, tokenVersion: { increment: 1 } },
      select: accountSelect,
    });
    await audit(tx, "USER_BLOCKED", actor, target, reason, { role: target.role });
    return accountView(updated);
  });
}

/** POST /api/admin/users/:userId/unblock { reason } */
async function unblockUser(actorId, userId, reason) {
  return prisma.$transaction(async (tx) => {
    const { target, actor } = await lockTarget(tx, actorId, userId);
    if (!target.isBlocked) throw ApiError.conflict("This account is not blocked", { isBlocked: false });
    const updated = await tx.user.update({
      where: { id: userId },
      data: { isBlocked: false, blockedAt: null, blockedReason: null },
      select: accountSelect,
    });
    await audit(tx, "USER_UNBLOCKED", actor, target, reason, {
      role: target.role,
      previousReason: target.blockedReason,
    });
    return accountView(updated);
  });
}

/** Open requests that would be stranded by leaving the given role */
async function openBookingsFor(tx, target) {
  const open = (extra) =>
    tx.bookingRequest.count({
      where: {
        ...extra,
        OR: [{ status: "PENDING" }, { status: "ACCEPTED", eventDate: { gte: startOfTodayUtc() } }],
      },
    });
  if (target.role === "CUSTOMER") return open({ customerId: target.id });
  if (target.providerProfile) return open({ providerProfileId: target.providerProfile.id });
  return 0;
}

/** POST /api/admin/users/:userId/role { role, reason, businessName? } */
async function changeRole(actorId, userId, { role, reason, businessName }) {
  if (!MANAGEABLE_ROLES.includes(role)) {
    throw ApiError.forbidden("Accounts can only be changed between customer and provider");
  }
  return prisma.$transaction(async (tx) => {
    const { target, actor } = await lockTarget(tx, actorId, userId);
    if (target.role === role) {
      throw ApiError.conflict(`This account is already a ${role.toLowerCase()}`, { role });
    }

    const openBookings = await openBookingsFor(tx, target);
    if (openBookings > 0) {
      throw ApiError.conflict(
        target.role === "CUSTOMER"
          ? "This customer has open booking requests. They must be cancelled or completed first."
          : "This provider has open booking requests. They must be answered or completed first.",
        { openBookings }
      );
    }

    let profile = target.providerProfile;
    let profileCreated = false;
    if (role === "PROVIDER") {
      if (!profile) {
        profile = await tx.providerProfile.create({
          data: { userId, businessName: businessName || target.name },
          select: { id: true, businessName: true },
        });
        profileCreated = true;
      } else if (businessName && businessName !== profile.businessName) {
        profile = await tx.providerProfile.update({
          where: { id: profile.id },
          data: { businessName },
          select: { id: true, businessName: true },
        });
      }
    }

    const updated = await tx.user.update({
      where: { id: userId },
      // tokenVersion + 1: the user signs in again and gets the screens of the new role
      data: { role, tokenVersion: { increment: 1 } },
      select: accountSelect,
    });
    await audit(tx, "USER_ROLE_CHANGED", actor, target, reason, {
      fromRole: target.role,
      toRole: role,
      ...(profile ? { providerProfileId: profile.id, businessName: profile.businessName, profileCreated } : {}),
    });
    return accountView(updated);
  });
}

/** GET /api/admin/audit-logs?targetUserId=&action=&page=&limit= (newest first) */
async function listAuditLogs({ targetUserId, action, page, limit }) {
  const where = {};
  if (targetUserId) where.targetUserId = targetUserId;
  if (action) where.action = action;
  const [total, entries] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: auditSelect,
    }),
  ]);
  return { entries, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

/** The latest audit entries about one user (for the user details page) */
function recentAuditFor(targetUserId, take = 10) {
  return prisma.adminAuditLog.findMany({
    where: { targetUserId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: auditSelect,
  });
}

module.exports = { MANAGEABLE_ROLES, blockUser, unblockUser, changeRole, listAuditLogs, recentAuditFor };
