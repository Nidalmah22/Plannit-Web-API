
// controllers/events.controller.js
// HTTP layer for events: read validated input -> call service -> send standard response.
// req.user.id comes from the verified JWT (requireAuth). Errors go to errorHandler automatically.

const eventsService = require("../services/events.service");
const overviewService = require("../services/overview.service");
const { sendSuccess, sendCreated, sendNoContent } = require("../utils/response");

// GET /api/events
async function list(req, res) {
  const { events, meta } = await eventsService.listEvents(req.user.id, req.validated.query);
  return sendSuccess(res, { events }, { meta });
}

// POST /api/events
async function create(req, res) {
  const event = await eventsService.createEvent(req.user.id, req.validated.body);
  return sendCreated(res, { event }, { message: "Event created" });
}

// GET /api/events/:eventId
async function getOne(req, res) {
  const event = await eventsService.getEvent(req.user.id, req.validated.params.eventId);
  return sendSuccess(res, { event });
}

// GET /api/events/:eventId/overview
async function overview(req, res) {
  const result = await overviewService.getEventOverview(req.user.id, req.validated.params.eventId);
  return sendSuccess(res, result);
}

// PATCH /api/events/:eventId
async function update(req, res) {
  const event = await eventsService.updateEvent(
    req.user.id,
    req.validated.params.eventId,
    req.validated.body
  );
  return sendSuccess(res, { event }, { message: "Event updated" });
}

// DELETE /api/events/:eventId
async function remove(req, res) {
  await eventsService.deleteEvent(req.user.id, req.validated.params.eventId);
  return sendNoContent(res);
}

module.exports = { list, create, getOne, overview, update, remove };
