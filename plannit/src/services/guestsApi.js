// src/services/guestsApi.js
// Guests endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.
// Every response includes the event's guest `summary`
// ({ total, accepted, pending, declined, acceptedPlusOnes, totalPlusOnes, expectedAttendees, responseRate }).

import { apiRequest } from "./http";

const guestsPath = (eventId) => `/events/${encodeURIComponent(eventId)}/guests`;

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

export const guestsApi = {
  // params: { rsvp?: "PENDING" | "ACCEPTED" | "DECLINED", search?: string }
  // -> { guests: [...], summary }
  listGuests: (eventId, params) => apiRequest(`${guestsPath(eventId)}${buildQuery(params)}`),

  // data: { name, email?: string | null, phone?: string | null, plusOnes?: number, rsvpStatus? }
  // -> { guest, summary }
  createGuest: (eventId, data) => apiRequest(guestsPath(eventId), { method: "POST", body: data }),

  // data: any subset of { name, email, phone, plusOnes, rsvpStatus } -> { guest, summary }
  updateGuest: (eventId, guestId, data) =>
    apiRequest(`${guestsPath(eventId)}/${encodeURIComponent(guestId)}`, {
      method: "PATCH",
      body: data,
    }),

  // -> { summary }
  deleteGuest: (eventId, guestId) =>
    apiRequest(`${guestsPath(eventId)}/${encodeURIComponent(guestId)}`, { method: "DELETE" }),
};
