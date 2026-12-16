
// routes/events.routes.js
// Events routes, mounted at /api/events (see routes/index.js).
// Every route requires a valid Bearer token.

const express = require("express");
const eventsController = require("../controllers/events.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const {
  eventIdParamSchema,
  createEventSchema,
  updateEventSchema,
  listEventsQuerySchema,
} = require("../validators/events.validators");

const router = express.Router();

// All events routes are protected
router.use(requireAuth);

// GET /api/events?type=&when=upcoming|past&search=&page=&limit=
router.get("/", validate({ query: listEventsQuerySchema }), eventsController.list);

// POST /api/events
router.post("/", validate({ body: createEventSchema }), eventsController.create);

// GET /api/events/:eventId/overview (kept before /:eventId)
router.get(
  "/:eventId/overview",
  validate({ params: eventIdParamSchema }),
  eventsController.overview
);

// GET /api/events/:eventId
router.get("/:eventId", validate({ params: eventIdParamSchema }), eventsController.getOne);

// PATCH /api/events/:eventId
router.patch(
  "/:eventId",
  validate({ params: eventIdParamSchema, body: updateEventSchema }),
  eventsController.update
);

// DELETE /api/events/:eventId
router.delete("/:eventId", validate({ params: eventIdParamSchema }), eventsController.remove);

module.exports = router;
