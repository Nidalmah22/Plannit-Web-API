// controllers/booking.controller.js
// HTTP layer for booking requests.
// Customer handlers: req.user.id is the authenticated CUSTOMER (from the database).
// Provider handlers: req.providerProfile.id is the signed-in provider's own profile.

const bookingService = require("../services/booking.service");
const { sendSuccess } = require("../utils/response");

// ---- Customer: /api/bookings ----

// POST /api/bookings
async function createBooking(req, res) {
  const booking = await bookingService.createBooking(req.user.id, req.validated.body);
  return sendSuccess(res, { booking }, { statusCode: 201, message: "Booking request sent" });
}

// GET /api/bookings?status=&page=&limit=
async function listMyBookings(req, res) {
  const { bookings, meta } = await bookingService.listCustomerBookings(req.user.id, req.validated.query);
  return sendSuccess(res, { bookings }, { meta });
}

// GET /api/bookings/:bookingId
async function getMyBooking(req, res) {
  const booking = await bookingService.getCustomerBooking(req.user.id, req.validated.params.bookingId);
  return sendSuccess(res, { booking });
}

// POST /api/bookings/:bookingId/cancel
async function cancelMyBooking(req, res) {
  const booking = await bookingService.cancelBooking(req.user.id, req.validated.params.bookingId);
  return sendSuccess(res, { booking }, { message: "Booking request cancelled" });
}

// ---- Provider: /api/provider/bookings ----

// GET /api/provider/bookings?status=&page=&limit=
async function listIncoming(req, res) {
  const { bookings, meta } = await bookingService.listProviderBookings(req.providerProfile.id, req.validated.query);
  return sendSuccess(res, { bookings }, { meta });
}

// GET /api/provider/bookings/:bookingId
async function getIncoming(req, res) {
  const booking = await bookingService.getProviderBooking(req.providerProfile.id, req.validated.params.bookingId);
  return sendSuccess(res, { booking });
}

// POST /api/provider/bookings/:bookingId/accept
async function acceptIncoming(req, res) {
  const booking = await bookingService.respondToBooking(
    req.providerProfile.id,
    req.validated.params.bookingId,
    "ACCEPTED",
    req.validated.body.response
  );
  return sendSuccess(res, { booking }, { message: "Booking request accepted" });
}

// POST /api/provider/bookings/:bookingId/decline
async function declineIncoming(req, res) {
  const booking = await bookingService.respondToBooking(
    req.providerProfile.id,
    req.validated.params.bookingId,
    "DECLINED",
    req.validated.body.response
  );
  return sendSuccess(res, { booking }, { message: "Booking request declined" });
}

module.exports = {
  createBooking,
  listMyBookings,
  getMyBooking,
  cancelMyBooking,
  listIncoming,
  getIncoming,
  acceptIncoming,
  declineIncoming,
};
