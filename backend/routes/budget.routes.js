// routes/budget.routes.js
// Budget routes, mounted at /api/events/:eventId/budget (see routes/index.js).
// mergeParams: true makes :eventId from the mount path available in req.params.

const express = require("express");
const budgetController = require("../controllers/budget.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const { budgetParamsSchema, setBudgetSchema } = require("../validators/budget.validators");

const router = express.Router({ mergeParams: true });

router.use(requireAuth);

// GET /api/events/:eventId/budget
router.get("/", validate({ params: budgetParamsSchema }), budgetController.getBudget);

// PUT /api/events/:eventId/budget  (create or update)
router.put(
  "/",
  validate({ params: budgetParamsSchema, body: setBudgetSchema }),
  budgetController.setBudget
);

module.exports = router;
