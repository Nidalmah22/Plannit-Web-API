// controllers/provider.controller.js
// HTTP layer for the provider API: read validated input -> call service -> send response.
// req.providerProfile is set by middlewares/providerProfile.js from the authenticated user.

const providerService = require("../services/provider.service");
const { sendSuccess, sendCreated, sendNoContent } = require("../utils/response");

// GET /api/provider/profile
async function getProfile(req, res) {
  return sendSuccess(res, { profile: req.providerProfile });
}

// PATCH /api/provider/profile
async function updateProfile(req, res) {
  const profile = await providerService.updateProfile(req.providerProfile.id, req.validated.body);
  return sendSuccess(res, { profile }, { message: "Profile updated" });
}

// GET /api/provider/listings
async function listListings(req, res) {
  const result = await providerService.listListings(req.providerProfile.id, req.validated.query);
  return sendSuccess(res, result);
}

// POST /api/provider/listings
async function createListing(req, res) {
  const listing = await providerService.createListing(req.providerProfile.id, req.validated.body);
  return sendCreated(res, { listing }, { message: "Listing saved as draft" });
}

// GET /api/provider/listings/:listingId
async function getListing(req, res) {
  const listing = await providerService.getListing(
    req.providerProfile.id,
    req.validated.params.listingId
  );
  return sendSuccess(res, { listing });
}

// PATCH /api/provider/listings/:listingId
async function updateListing(req, res) {
  const listing = await providerService.updateListing(
    req.providerProfile.id,
    req.validated.params.listingId,
    req.validated.body
  );
  return sendSuccess(res, { listing }, { message: "Listing updated" });
}

// DELETE /api/provider/listings/:listingId
async function deleteListing(req, res) {
  await providerService.deleteListing(req.providerProfile.id, req.validated.params.listingId);
  return sendNoContent(res);
}

// POST /api/provider/listings/:listingId/submit
async function submitListing(req, res) {
  const listing = await providerService.submitListing(
    req.providerProfile.id,
    req.validated.params.listingId
  );
  return sendSuccess(res, { listing }, { message: "Listing submitted for review" });
}

module.exports = {
  getProfile,
  updateProfile,
  listListings,
  createListing,
  getListing,
  updateListing,
  deleteListing,
  submitListing,
};
