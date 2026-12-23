// routes/listings.routes.js
// Public marketplace listings, mounted at /api/listings (see routes/index.js).
// Read-only and anonymous: no route here can create, change or approve a listing.

const express = require("express");
const listingsController = require("../controllers/listings.controller");
const validate = require("../middlewares/validate");
const { listingParamsSchema, publicListingsQuerySchema } = require("../validators/provider.validators");

const router = express.Router();

// GET /api/listings (search approved listings)
router.get("/", validate({ query: publicListingsQuerySchema }), listingsController.search);

// GET /api/listings/:listingId (404 unless the listing is public)
router.get("/:listingId", validate({ params: listingParamsSchema }), listingsController.getOne);

module.exports = router;
