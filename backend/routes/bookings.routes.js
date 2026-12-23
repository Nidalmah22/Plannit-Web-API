// routes/bookings.routes.js
// Customer booking requests, mounted at /api/bookings (see routes/index.js).
// Every route: valid token (requireAuth) + CUSTOMER role read from the database.
// Providers and admins get 403; anonymous requests get 401.
// (Providers manage incoming requests under /api/provider/bookings.)

const express = require("express");
const bookingController = require("../controllers/booking.controller");
const validate = require("../middlewares/validate");
const { requireAuth, requireRole } = require("../middlewares/auth");
const {
  createBookingSchema,
  bookingParamsSchema,
  listBookingsQuerySchema,
} = require("../validators/booking.validators");

const router = express.Router();

router.use(requireAuth, requireRole("CUSTOMER"));

// POST /api/bookings  { listingId, eventDate, guestCount, message, contactPhone? }
router.post("/", validate({ body: createBookingSchema }), bookingController.createBooking);

// GET /api/bookings?status=&page=&limit=
router.get("/", validate({ query: listBookingsQuerySchema }), bookingController.listMyBookings);

// GET /api/bookings/:bookingId
router.get("/:bookingId", validate({ params: bookingParamsSchema }), bookingController.getMyBooking);

// POST /api/bookings/:bookingId/cancel  (PENDING or ACCEPTED -> CANCELLED)
router.post("/:bookingId/cancel", validate({ params: bookingParamsSchema }), bookingController.cancelMyBooking);

module.exports = router;
