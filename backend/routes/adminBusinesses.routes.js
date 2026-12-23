// routes/adminBusinesses.routes.js
// Admin-managed businesses, mounted at /api/admin/businesses by routes/admin.routes.js,
// AFTER its requireAuth + requireRole("ADMIN") guard: admins only.
// Approve / reject / pause of their listings use the existing /api/admin/listings routes.

const express = require("express");
const controller = require("../controllers/adminBusinesses.controller");
const validate = require("../middlewares/validate");
const {
  businessParamsSchema,
  businessListingParamsSchema,
  businessesQuerySchema,
  createBusinessSchema,
  updateBusinessSchema,
  updateManagedListingSchema,
  recordConsentSchema,
  submitManagedListingSchema,
  transferBusinessSchema,
} = require("../validators/adminBusinesses.validators");

const router = express.Router();

// GET /api/admin/businesses?q=&city=&categoryId=&status=&flagged=&page=&limit=
router.get("/", validate({ query: businessesQuerySchema }), controller.list);
// POST /api/admin/businesses  { businessName, city, ..., consent: { method, date, note? }, listing: { ... } }
router.post("/", validate({ body: createBusinessSchema }), controller.create);
// GET /api/admin/businesses/:businessId
router.get("/:businessId", validate({ params: businessParamsSchema }), controller.get);
// PATCH /api/admin/businesses/:businessId  { ...fields, expectedUpdatedAt }
router.patch("/:businessId", validate({ params: businessParamsSchema, body: updateBusinessSchema }), controller.update);
// POST /api/admin/businesses/:businessId/consent  { method, date, note?, expectedUpdatedAt }
router.post(
  "/:businessId/consent",
  validate({ params: businessParamsSchema, body: recordConsentSchema }),
  controller.recordConsent
);
// PATCH /api/admin/businesses/:businessId/listings/:listingId  { ...fields, expectedUpdatedAt }
router.patch(
  "/:businessId/listings/:listingId",
  validate({ params: businessListingParamsSchema, body: updateManagedListingSchema }),
  controller.updateListing
);
// POST /api/admin/businesses/:businessId/listings/:listingId/submit  { expectedUpdatedAt }
router.post(
  "/:businessId/listings/:listingId/submit",
  validate({ params: businessListingParamsSchema, body: submitManagedListingSchema }),
  controller.submitListing
);
// POST /api/admin/businesses/:businessId/transfer  { providerEmail, reason, expectedUpdatedAt }
router.post(
  "/:businessId/transfer",
  validate({ params: businessParamsSchema, body: transferBusinessSchema }),
  controller.transfer
);

module.exports = router;
