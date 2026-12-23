// src/services/adminApi.js
// Admin endpoints of the PLANNIT Express backend (/api/admin/...).
// The backend allows these only for accounts whose database role is ADMIN; the frontend
// never sends a role. Responses are real database data (no mock listings).

import { apiRequest } from "./http";

const listingPath = (listingId) => `/admin/listings/${encodeURIComponent(listingId)}`;
const idPath = (base, id) => `/admin/${base}/${encodeURIComponent(id)}`;

// "?a=1&b=x" from the given values, skipping empty ones
const query = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

const listWithMeta = async (path, params, key) => {
  const { data, meta } = await apiRequest(`${path}${query(params)}`, { withMeta: true });
  return { [key]: data[key], meta };
};

export const adminApi = {
  // { status = "PENDING" (or "ALL"), q?, categoryId?, city?, providerId?, page = 1, limit = 20 }
  // -> { listings, meta: { page, limit, total, totalPages, counts: { DRAFT, PENDING, APPROVED, REJECTED, ALL } } }
  listListings: ({ status = "PENDING", page = 1, limit = 20, ...filters } = {}) =>
    listWithMeta("/admin/listings", { status, ...filters, page, limit }, "listings"),

  // -> { listing }
  getListing: (listingId) => apiRequest(listingPath(listingId)),

  // Decisions carry the version the admin reviewed (the listing's updatedAt as displayed).
  // If the listing changed since, the backend refuses with 409 { stale: true }.

  // PENDING -> APPROVED. -> { listing }
  approveListing: (listingId, expectedUpdatedAt) =>
    apiRequest(`${listingPath(listingId)}/approve`, { method: "POST", body: { expectedUpdatedAt } }),

  // PENDING -> REJECTED with a reason (10–1000 characters). -> { listing }
  rejectListing: (listingId, reason, expectedUpdatedAt) =>
    apiRequest(`${listingPath(listingId)}/reject`, { method: "POST", body: { reason, expectedUpdatedAt } }),

  // Pause / resume an APPROVED listing (same version check). -> { listing }
  setListingAvailability: (listingId, isAvailable, expectedUpdatedAt) =>
    apiRequest(`${listingPath(listingId)}/availability`, { method: "PATCH", body: { isAvailable, expectedUpdatedAt } }),

  // ---- Platform administration (Phase P5) ----

  // -> { overview }
  overview: () => apiRequest("/admin/overview"),

  // { q?, role?, status? ("ACTIVE" | "BLOCKED"), page?, limit? } -> { users, meta: { ..., counts } }
  listUsers: (params) => listWithMeta("/admin/users", params, "users"),
  // -> { user } (with isBlocked, blockedReason, auditLog, manageable)
  getUser: (userId) => apiRequest(idPath("users", userId)),

  // ---- Account management (Phase P6). Never for ADMIN accounts; a reason is required. ----
  // -> { user }
  blockUser: (userId, reason) => apiRequest(`${idPath("users", userId)}/block`, { method: "POST", body: { reason } }),
  unblockUser: (userId, reason) => apiRequest(`${idPath("users", userId)}/unblock`, { method: "POST", body: { reason } }),
  // role: "CUSTOMER" | "PROVIDER"; businessName optional (new provider profile)
  changeUserRole: (userId, { role, reason, businessName }) =>
    apiRequest(`${idPath("users", userId)}/role`, {
      method: "POST",
      body: { role, reason, ...(businessName ? { businessName } : {}) },
    }),
  // { targetUserId?, action?, page?, limit? } -> { entries, meta }
  listAuditLogs: (params) => listWithMeta("/admin/audit-logs", params, "entries"),

  // { q?, page?, limit? } -> { providers, meta }
  listProviders: (params) => listWithMeta("/admin/providers", params, "providers"),
  // -> { provider } (by provider profile id)
  getProvider: (providerId) => apiRequest(idPath("providers", providerId)),

  // Read-only. { status?, q?, page?, limit? } -> { bookings, meta: { ..., counts } }
  listBookings: (params) => listWithMeta("/admin/bookings", params, "bookings"),
  // -> { booking }
  getBooking: (bookingId) => apiRequest(idPath("bookings", bookingId)),

  // -> { categories }
  listCategories: () => apiRequest("/admin/categories"),
  // -> { category } (with deactivation: { allowed, blockers })
  getCategory: (categoryId) => apiRequest(idPath("categories", categoryId)),
  // -> { category }
  setCategoryActive: (categoryId, isActive) =>
    apiRequest(idPath("categories", categoryId), { method: "PATCH", body: { isActive } }),

  // ---- Admin-managed businesses (listed with the owner's permission, no provider account) ----
  // Approve / reject / pause their listings with approveListing / rejectListing / setListingAvailability.
  // Every change carries the version being edited (expectedUpdatedAt); 409 { stale: true } otherwise.

  // { q?, city?, categoryId?, status?, flagged? ("true" | "false"), page?, limit? }
  // -> { businesses, meta: { ..., counts: { ALL, DRAFT, PENDING, APPROVED, REJECTED, flagged, claimed } } }
  listBusinesses: (params) => listWithMeta("/admin/businesses", params, "businesses"),
  // -> { business } (with listings and auditLog)
  getBusiness: (businessId) => apiRequest(idPath("businesses", businessId)),
  // { businessName, city, ..., consent: { method, date, note? }, listing: { categoryId, city, ... } } -> { business }
  createBusiness: (body) => apiRequest("/admin/businesses", { method: "POST", body }),
  // -> { business }
  updateBusiness: (businessId, body) => apiRequest(idPath("businesses", businessId), { method: "PATCH", body }),
  recordBusinessConsent: (businessId, body) =>
    apiRequest(`${idPath("businesses", businessId)}/consent`, { method: "POST", body }),
  updateBusinessListing: (businessId, listingId, body) =>
    apiRequest(`${idPath("businesses", businessId)}/listings/${encodeURIComponent(listingId)}`, { method: "PATCH", body }),
  submitBusinessListing: (businessId, listingId, expectedUpdatedAt) =>
    apiRequest(`${idPath("businesses", businessId)}/listings/${encodeURIComponent(listingId)}/submit`, {
      method: "POST",
      body: { expectedUpdatedAt },
    }),
  // { providerEmail, reason, expectedUpdatedAt } -> { business }
  transferBusiness: (businessId, body) =>
    apiRequest(`${idPath("businesses", businessId)}/transfer`, { method: "POST", body }),
};
