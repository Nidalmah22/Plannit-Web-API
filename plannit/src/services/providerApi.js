// src/services/providerApi.js
// Provider endpoints of the PLANNIT Express backend (/api/provider/...).
// The backend allows these only for PROVIDER accounts and only on the provider's own data;
// nothing here sends a role or a provider id: both come from the signed-in session.
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

const listingPath = (listingId) => `/provider/listings/${encodeURIComponent(listingId)}`;

export const providerApi = {
  // -> { profile }
  getProfile: () => apiRequest("/provider/profile"),

  // patch: { businessName?, description?, phone?, city?, address? } -> { profile }
  updateProfile: (patch) => apiRequest("/provider/profile", { method: "PATCH", body: patch }),

  // -> { listings, summary: { total, DRAFT, PENDING, APPROVED, REJECTED } }
  listListings: ({ status } = {}) =>
    apiRequest(`/provider/listings${status ? `?status=${encodeURIComponent(status)}` : ""}`),

  // -> { listing }   (always created as DRAFT)
  createListing: (payload) => apiRequest("/provider/listings", { method: "POST", body: payload }),

  // -> { listing }
  getListing: (listingId) => apiRequest(listingPath(listingId)),

  // -> { listing }   ("images", when sent, replaces the whole list)
  updateListing: (listingId, patch) =>
    apiRequest(listingPath(listingId), { method: "PATCH", body: patch }),

  // -> null (204)
  deleteListing: (listingId) => apiRequest(listingPath(listingId), { method: "DELETE" }),

  // DRAFT/REJECTED -> PENDING. -> { listing }
  submitListing: (listingId) =>
    apiRequest(`${listingPath(listingId)}/submit`, { method: "POST" }),
};
