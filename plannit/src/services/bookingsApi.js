// src/services/bookingsApi.js
// Booking request endpoints of the PLANNIT Express backend.
//   Customer (CUSTOMER role only): /api/bookings
//   Provider (PROVIDER role only): /api/provider/bookings
// Nothing here sends a role, customer id or provider id: the backend takes the customer from
// the session and derives the provider from the listing.
// Lists use `withMeta` and return { data: { bookings }, meta: { page, limit, total, totalPages, counts } }.

import { apiRequest } from "./http";

const query = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

const customerPath = (bookingId) => `/bookings/${encodeURIComponent(bookingId)}`;
const providerPath = (bookingId) => `/provider/bookings/${encodeURIComponent(bookingId)}`;

export const bookingsApi = {
  // payload: { listingId, eventDate: "YYYY-MM-DD", guestCount, message, contactPhone? } -> { booking }
  create: (payload) => apiRequest("/bookings", { method: "POST", body: payload }),

  // { status?, page?, limit? } -> { data: { bookings }, meta }
  list: (params) => apiRequest(`/bookings${query(params)}`, { withMeta: true }),

  // -> { booking }
  get: (bookingId) => apiRequest(customerPath(bookingId)),

  // PENDING or ACCEPTED -> CANCELLED. -> { booking }
  cancel: (bookingId) => apiRequest(`${customerPath(bookingId)}/cancel`, { method: "POST" }),
};

export const providerBookingsApi = {
  // { status?, page?, limit? } -> { data: { bookings }, meta }
  list: (params) => apiRequest(`/provider/bookings${query(params)}`, { withMeta: true }),

  // -> { booking }
  get: (bookingId) => apiRequest(providerPath(bookingId)),

  // PENDING -> ACCEPTED, optional reply. -> { booking }
  accept: (bookingId, response) =>
    apiRequest(`${providerPath(bookingId)}/accept`, { method: "POST", body: response ? { response } : {} }),

  // PENDING -> DECLINED, optional reply. -> { booking }
  decline: (bookingId, response) =>
    apiRequest(`${providerPath(bookingId)}/decline`, { method: "POST", body: response ? { response } : {} }),
};
