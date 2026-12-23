// src/services/listingsApi.js
// Public marketplace listings (GET /api/listings, read-only, no login needed).
// The backend only ever returns APPROVED, available listings in active categories.

import { apiRequest } from "./http";

function searchPath(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return `/listings${query ? `?${query}` : ""}`;
}

export const listingsApi = {
  // filters: { category (slug), categoryId, city, area, minPrice, maxPrice, minCapacity, page, limit }
  // -> { listings: [card] }
  search: (filters = {}) => apiRequest(searchPath(filters), { auth: false }),

  // Same as search, with pagination: -> { data: { listings }, meta: { page, limit, total, totalPages } }
  searchPage: (filters = {}) => apiRequest(searchPath(filters), { auth: false, withMeta: true }),

  // -> { listing }   (404 unless the listing is public)
  get: (listingId) => apiRequest(`/listings/${encodeURIComponent(listingId)}`, { auth: false }),
};
