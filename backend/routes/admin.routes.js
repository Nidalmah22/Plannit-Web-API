// routes/admin.routes.js
// Admin API, mounted at /api/admin (see routes/index.js).
// Every route: valid token (requireAuth) + ADMIN role read from the database (requireRole).
// Customers and providers get 403; anonymous requests get 401.
// There is no way to become ADMIN through the API (see scripts/promote-admin.js).

const express = require("express");
const adminController = require("../controllers/admin.controller");
const adminBusinessesRoutes = require("./adminBusinesses.routes");
const validate = require("../middlewares/validate");
const { requireAuth, requireRole } = require("../middlewares/auth");
const {
  adminListingParamsSchema,
  adminListingsQuerySchema,
  approveListingSchema,
  rejectListingSchema,
  listingAvailabilitySchema,
  adminUsersQuerySchema,
  adminUserParamsSchema,
  adminProvidersQuerySchema,
  adminProviderParamsSchema,
  adminBookingsQuerySchema,
  adminBookingParamsSchema,
  adminCategoryParamsSchema,
  categoryActiveSchema,
  accountActionSchema,
  changeRoleSchema,
  auditLogsQuerySchema,
} = require("../validators/admin.validators");

const router = express.Router();

router.use(requireAuth, requireRole("ADMIN"));

// Admin-managed businesses (listed with the owner's permission; no provider account)
router.use("/businesses", adminBusinessesRoutes);

// GET /api/admin/overview  (platform statistics)
router.get("/overview", adminController.overview);

// GET /api/admin/listings?status=PENDING|...|ALL&q=&categoryId=&city=&providerId=&page=&limit=
router.get("/listings", validate({ query: adminListingsQuerySchema }), adminController.listListings);

// GET /api/admin/listings/:listingId
router.get("/listings/:listingId", validate({ params: adminListingParamsSchema }), adminController.getListing);

// POST /api/admin/listings/:listingId/approve  { expectedUpdatedAt }  (PENDING -> APPROVED)
router.post(
  "/listings/:listingId/approve",
  validate({ params: adminListingParamsSchema, body: approveListingSchema }),
  adminController.approveListing
);

// POST /api/admin/listings/:listingId/reject  { expectedUpdatedAt, reason }  (PENDING -> REJECTED)
router.post(
  "/listings/:listingId/reject",
  validate({ params: adminListingParamsSchema, body: rejectListingSchema }),
  adminController.rejectListing
);

// PATCH /api/admin/listings/:listingId/availability  { isAvailable, expectedUpdatedAt }  (APPROVED only)
router.patch(
  "/listings/:listingId/availability",
  validate({ params: adminListingParamsSchema, body: listingAvailabilitySchema }),
  adminController.setListingAvailability
);

// ---- Users and providers (no deletion; block / role changes below) ----

// GET /api/admin/users?q=&role=&page=&limit=
router.get("/users", validate({ query: adminUsersQuerySchema }), adminController.listUsers);
// GET /api/admin/users/:userId
router.get("/users/:userId", validate({ params: adminUserParamsSchema }), adminController.getUser);

// GET /api/admin/providers?q=&page=&limit=
router.get("/providers", validate({ query: adminProvidersQuerySchema }), adminController.listProviders);
// GET /api/admin/providers/:providerId  (provider profile id)
router.get("/providers/:providerId", validate({ params: adminProviderParamsSchema }), adminController.getProvider);

// ---- Account management (Phase P6). Never for ADMIN accounts; a reason is always required. ----

// POST /api/admin/users/:userId/block  { reason }
router.post(
  "/users/:userId/block",
  validate({ params: adminUserParamsSchema, body: accountActionSchema }),
  adminController.blockUser
);
// POST /api/admin/users/:userId/unblock  { reason }
router.post(
  "/users/:userId/unblock",
  validate({ params: adminUserParamsSchema, body: accountActionSchema }),
  adminController.unblockUser
);
// POST /api/admin/users/:userId/role  { role: CUSTOMER|PROVIDER, reason, businessName? }
router.post(
  "/users/:userId/role",
  validate({ params: adminUserParamsSchema, body: changeRoleSchema }),
  adminController.changeUserRole
);
// GET /api/admin/audit-logs?targetUserId=&action=&page=&limit=
router.get("/audit-logs", validate({ query: auditLogsQuerySchema }), adminController.listAuditLogs);

// ---- Booking requests (read-only: admins never accept, decline, cancel or edit them) ----

// GET /api/admin/bookings?status=&q=&page=&limit=
router.get("/bookings", validate({ query: adminBookingsQuerySchema }), adminController.listBookings);
// GET /api/admin/bookings/:bookingId
router.get("/bookings/:bookingId", validate({ params: adminBookingParamsSchema }), adminController.getBooking);

// ---- Categories (activate / deactivate only; never created or deleted here) ----

// GET /api/admin/categories
router.get("/categories", adminController.listCategories);
// GET /api/admin/categories/:categoryId
router.get("/categories/:categoryId", validate({ params: adminCategoryParamsSchema }), adminController.getCategory);
// PATCH /api/admin/categories/:categoryId  { isActive }
router.patch(
  "/categories/:categoryId",
  validate({ params: adminCategoryParamsSchema, body: categoryActiveSchema }),
  adminController.setCategoryActive
);

module.exports = router;
