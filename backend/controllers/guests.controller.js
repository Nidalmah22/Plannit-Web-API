// controllers/guests.controller.js
// HTTP layer for an event's guests. req.user.id comes from the verified JWT.

const guestsService = require("../services/guests.service");
const { sendSuccess, sendCreated } = require("../utils/response");

// GET /api/events/:eventId/guests
async function list(req, res) {
  const result = await guestsService.listGuests(
    req.user.id,
    req.validated.params.eventId,
    req.validated.query
  );
  return sendSuccess(res, result);
}

// POST /api/events/:eventId/guests
async function create(req, res) {
  const result = await guestsService.createGuest(
    req.user.id,
    req.validated.params.eventId,
    req.validated.body
  );
  return sendCreated(res, result, { message: "Guest added" });
}

// PATCH /api/events/:eventId/guests/:guestId
async function update(req, res) {
  const { eventId, guestId } = req.validated.params;
  const result = await guestsService.updateGuest(req.user.id, eventId, guestId, req.validated.body);
  return sendSuccess(res, result, { message: "Guest updated" });
}

// DELETE /api/events/:eventId/guests/:guestId
// Returns 200 with the updated summary (instead of 204) so the screen can refresh its counts.
async function remove(req, res) {
  const { eventId, guestId } = req.validated.params;
  const result = await guestsService.deleteGuest(req.user.id, eventId, guestId);
  return sendSuccess(res, result, { message: "Guest deleted" });
}

module.exports = { list, create, update, remove };