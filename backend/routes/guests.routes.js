// routes/guests.routes.js
// Guest routes, mounted at /api/events/:eventId/guests (see routes/index.js).
// mergeParams: true makes :eventId from the mount path available in req.params.

const express = require("express");
const guestsController = require("../controllers/guests.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const {
  guestListParamsSchema,
  guestParamsSchema,
  listGuestsQuerySchema,
  createGuestSchema,
  updateGuestSchema,
} = require("../validators/guests.validators");

const router = express.Router({ mergeParams: true });

router.use(requireAuth);

// GET /api/events/:eventId/guests?rsvp=PENDING|ACCEPTED|DECLINED&search=
router.get(
  "/",
  validate({ params: guestListParamsSchema, query: listGuestsQuerySchema }),
  guestsController.list
);

// POST /api/events/:eventId/guests
router.post(
  "/",
  validate({ params: guestListParamsSchema, body: createGuestSchema }),
  guestsController.create
);

// PATCH /api/events/:eventId/guests/:guestId  (edit details or change RSVP)
router.patch(
  "/:guestId",
  validate({ params: guestParamsSchema, body: updateGuestSchema }),
  guestsController.update
);

// DELETE /api/events/:eventId/guests/:guestId
router.delete("/:guestId", validate({ params: guestParamsSchema }), guestsController.remove);

module.exports = router;