// controllers/adminBusinesses.controller.js
// HTTP layer for admin-managed businesses. req.user.id is the authenticated ADMIN.

const service = require("../services/adminBusinesses.service");
const { sendSuccess } = require("../utils/response");

// GET /api/admin/businesses
async function list(req, res) {
  const { businesses, meta } = await service.listBusinesses(req.validated.query);
  return sendSuccess(res, { businesses }, { meta });
}

// GET /api/admin/businesses/:businessId
async function get(req, res) {
  const business = await service.getBusiness(req.validated.params.businessId);
  return sendSuccess(res, { business });
}

// POST /api/admin/businesses
async function create(req, res) {
  const business = await service.createBusiness(req.user.id, req.validated.body);
  return sendSuccess(res, { business }, { statusCode: 201, message: "Business created" });
}

// PATCH /api/admin/businesses/:businessId
async function update(req, res) {
  const business = await service.updateBusiness(req.user.id, req.validated.params.businessId, req.validated.body);
  return sendSuccess(res, { business }, { message: "Business updated" });
}

// POST /api/admin/businesses/:businessId/consent
async function recordConsent(req, res) {
  const business = await service.recordConsent(req.user.id, req.validated.params.businessId, req.validated.body);
  return sendSuccess(res, { business }, { message: "Consent recorded" });
}

// PATCH /api/admin/businesses/:businessId/listings/:listingId
async function updateListing(req, res) {
  const { businessId, listingId } = req.validated.params;
  const business = await service.updateManagedListing(req.user.id, businessId, listingId, req.validated.body);
  return sendSuccess(res, { business }, { message: "Listing updated" });
}

// POST /api/admin/businesses/:businessId/listings/:listingId/submit
async function submitListing(req, res) {
  const { businessId, listingId } = req.validated.params;
  const business = await service.submitManagedListing(req.user.id, businessId, listingId, req.validated.body);
  return sendSuccess(res, { business }, { message: "Listing sent to review" });
}

// POST /api/admin/businesses/:businessId/transfer
async function transfer(req, res) {
  const business = await service.transferBusiness(req.user.id, req.validated.params.businessId, req.validated.body);
  return sendSuccess(res, { business }, { message: "Business transferred to its owner" });
}

module.exports = { list, get, create, update, recordConsent, updateListing, submitListing, transfer };
