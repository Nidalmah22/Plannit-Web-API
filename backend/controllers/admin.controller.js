// controllers/admin.controller.js
// HTTP layer for the admin API. req.user.id is the authenticated ADMIN (from the database).

const adminService = require("../services/admin.service");
const adminManage = require("../services/adminManage.service");
const adminAccounts = require("../services/adminAccounts.service");
const { sendSuccess } = require("../utils/response");

// GET /api/admin/listings
async function listListings(req, res) {
  const { listings, meta } = await adminService.listListings(req.validated.query);
  return sendSuccess(res, { listings }, { meta });
}

// GET /api/admin/listings/:listingId
async function getListing(req, res) {
  const listing = await adminService.getListing(req.validated.params.listingId);
  return sendSuccess(res, { listing });
}

// POST /api/admin/listings/:listingId/approve
async function approveListing(req, res) {
  const listing = await adminService.approveListing(
    req.user.id,
    req.validated.params.listingId,
    req.validated.body.expectedUpdatedAt
  );
  return sendSuccess(res, { listing }, { message: "Listing approved" });
}

// POST /api/admin/listings/:listingId/reject
async function rejectListing(req, res) {
  const listing = await adminService.rejectListing(
    req.user.id,
    req.validated.params.listingId,
    req.validated.body.expectedUpdatedAt,
    req.validated.body.reason
  );
  return sendSuccess(res, { listing }, { message: "Listing rejected" });
}


// ---- Phase P5: platform administration ----

// PATCH /api/admin/listings/:listingId/availability
async function setListingAvailability(req, res) {
  const { isAvailable, expectedUpdatedAt } = req.validated.body;
  const listing = await adminService.setListingAvailability(req.validated.params.listingId, isAvailable, expectedUpdatedAt);
  return sendSuccess(res, { listing }, { message: isAvailable ? "Listing resumed" : "Listing paused" });
}

// GET /api/admin/overview
async function overview(req, res) {
  return sendSuccess(res, { overview: await adminManage.getOverview() });
}

// GET /api/admin/users
async function listUsers(req, res) {
  const { users, meta } = await adminManage.listUsers(req.validated.query);
  return sendSuccess(res, { users }, { meta });
}

// GET /api/admin/users/:userId
async function getUser(req, res) {
  return sendSuccess(res, { user: await adminManage.getUser(req.validated.params.userId) });
}

// GET /api/admin/providers
async function listProviders(req, res) {
  const { providers, meta } = await adminManage.listProviders(req.validated.query);
  return sendSuccess(res, { providers }, { meta });
}

// GET /api/admin/providers/:providerId
async function getProvider(req, res) {
  return sendSuccess(res, { provider: await adminManage.getProvider(req.validated.params.providerId) });
}

// GET /api/admin/bookings
async function listBookings(req, res) {
  const { bookings, meta } = await adminManage.listBookings(req.validated.query);
  return sendSuccess(res, { bookings }, { meta });
}

// GET /api/admin/bookings/:bookingId
async function getBooking(req, res) {
  return sendSuccess(res, { booking: await adminManage.getBooking(req.validated.params.bookingId) });
}

// GET /api/admin/categories
async function listCategories(req, res) {
  return sendSuccess(res, await adminManage.listCategories());
}

// GET /api/admin/categories/:categoryId
async function getCategory(req, res) {
  return sendSuccess(res, { category: await adminManage.getCategory(req.validated.params.categoryId) });
}

// PATCH /api/admin/categories/:categoryId
async function setCategoryActive(req, res) {
  const category = await adminManage.setCategoryActive(req.validated.params.categoryId, req.validated.body.isActive);
  return sendSuccess(res, { category }, { message: category.isActive ? "Category activated" : "Category deactivated" });
}

// ---- Phase P6: account management ----

// POST /api/admin/users/:userId/block  { reason }
async function blockUser(req, res) {
  const user = await adminAccounts.blockUser(req.user.id, req.validated.params.userId, req.validated.body.reason);
  return sendSuccess(res, { user }, { message: "Account blocked" });
}

// POST /api/admin/users/:userId/unblock  { reason }
async function unblockUser(req, res) {
  const user = await adminAccounts.unblockUser(req.user.id, req.validated.params.userId, req.validated.body.reason);
  return sendSuccess(res, { user }, { message: "Account unblocked" });
}

// POST /api/admin/users/:userId/role  { role, reason, businessName? }
async function changeUserRole(req, res) {
  const user = await adminAccounts.changeRole(req.user.id, req.validated.params.userId, req.validated.body);
  return sendSuccess(res, { user }, { message: "Role changed" });
}

// GET /api/admin/audit-logs
async function listAuditLogs(req, res) {
  const { entries, meta } = await adminAccounts.listAuditLogs(req.validated.query);
  return sendSuccess(res, { entries }, { meta });
}

module.exports = {
  blockUser,
  unblockUser,
  changeUserRole,
  listAuditLogs,
  listListings,
  getListing,
  approveListing,
  rejectListing,
  setListingAvailability,
  overview,
  listUsers,
  getUser,
  listProviders,
  getProvider,
  listBookings,
  getBooking,
  listCategories,
  getCategory,
  setCategoryActive,
};
