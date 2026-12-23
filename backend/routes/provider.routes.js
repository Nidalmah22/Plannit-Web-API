// routes/provider.routes.js
// Provider API, mounted at /api/provider (see routes/index.js).
// Every route: valid token (requireAuth) + PROVIDER role from the database (requireRole)
// + the provider's own profile (loadProviderProfile). Customers and admins get 403.

const express = require("express");
const providerController = require("../controllers/provider.controller");
const validate = require("../middlewares/validate");
const { requireAuth, requireRole } = require("../middlewares/auth");
const { loadProviderProfile } = require("../middlewares/providerProfile");
const {
  updateProviderProfileSchema,
  listingParamsSchema,
  listListingsQuerySchema,
  createListingSchema,
  updateListingSchema,
} = require("../validators/provider.validators");
const bookingController = require("../controllers/booking.controller");
const {
  bookingParamsSchema,
  listBookingsQuerySchema,
  respondBookingSchema,
} = require("../validators/booking.validators");

const router = express.Router();

router.use(requireAuth, requireRole("PROVIDER"), loadProviderProfile);

// ---- Business profile ----

// GET /api/provider/profile
router.get("/profile", providerController.getProfile);

// PATCH /api/provider/profile
router.patch(
  "/profile",
  validate({ body: updateProviderProfileSchema }),
  providerController.updateProfile
);

// ---- Own listings ----

// GET /api/provider/listings?status=DRAFT|PENDING|APPROVED|REJECTED
router.get("/listings", validate({ query: listListingsQuerySchema }), providerController.listListings);

// POST /api/provider/listings (always created as DRAFT)
router.post("/listings", validate({ body: createListingSchema }), providerController.createListing);

// GET /api/provider/listings/:listingId
router.get(
  "/listings/:listingId",
  validate({ params: listingParamsSchema }),
  providerController.getListing
);

// PATCH /api/provider/listings/:listingId
router.patch(
  "/listings/:listingId",
  validate({ params: listingParamsSchema, body: updateListingSchema }),
  providerController.updateListing
);

// DELETE /api/provider/listings/:listingId
router.delete(
  "/listings/:listingId",
  validate({ params: listingParamsSchema }),
  providerController.deleteListing
);

// POST /api/provider/listings/:listingId/submit (DRAFT/REJECTED -> PENDING)
router.post(
  "/listings/:listingId/submit",
  validate({ params: listingParamsSchema }),
  providerController.submitListing
);

// ---- Incoming booking requests (only requests for this provider's listings) ----

// GET /api/provider/bookings?status=&page=&limit=
router.get("/bookings", validate({ query: listBookingsQuerySchema }), bookingController.listIncoming);

// GET /api/provider/bookings/:bookingId
router.get("/bookings/:bookingId", validate({ params: bookingParamsSchema }), bookingController.getIncoming);

// POST /api/provider/bookings/:bookingId/accept  { response? }  (PENDING -> ACCEPTED)
router.post(
  "/bookings/:bookingId/accept",
  validate({ params: bookingParamsSchema, body: respondBookingSchema }),
  bookingController.acceptIncoming
);

// POST /api/provider/bookings/:bookingId/decline  { response? }  (PENDING -> DECLINED)
router.post(
  "/bookings/:bookingId/decline",
  validate({ params: bookingParamsSchema, body: respondBookingSchema }),
  bookingController.declineIncoming
);

module.exports = router;
