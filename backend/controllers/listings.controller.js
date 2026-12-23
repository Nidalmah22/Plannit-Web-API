// controllers/listings.controller.js
// Public, read-only marketplace listings (GET /api/listings...).
// Only APPROVED + available listings in an active category are ever returned
// (services/marketplace.service.js: PUBLIC_LISTING_WHERE).

const marketplaceService = require("../services/marketplace.service");
const { sendSuccess } = require("../utils/response");

// GET /api/listings?category=&categoryId=&city=&area=&minPrice=&maxPrice=&minCapacity=&page=&limit=
async function search(req, res) {
  const { listings, meta } = await marketplaceService.searchPublicListings(req.validated.query);
  return sendSuccess(res, { listings }, { meta });
}

// GET /api/listings/:listingId
async function getOne(req, res) {
  const listing = await marketplaceService.getPublicListing(req.validated.params.listingId);
  return sendSuccess(res, { listing });
}

module.exports = { search, getOne };
