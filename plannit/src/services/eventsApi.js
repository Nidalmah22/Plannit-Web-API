// src/services/eventsApi.js
// Events endpoints of the PLANNIT Express backend (Step 2.1).
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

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

export const eventsApi = {
  // -> { events: [...] }   params: { type?, when?: "upcoming" | "past", search?, page?, limit? }
  list: (params) => apiRequest(`/events${buildQuery(params)}`),

  // -> { event }   (includes budget and counts)
  get: (eventId) => apiRequest(`/events/${encodeURIComponent(eventId)}`),

  // data: { title, eventType, date?: "YYYY-MM-DD" | null, location?: string | null } -> { event }
  create: (data) => apiRequest("/events", { method: "POST", body: data }),

  // data: any subset of the create fields -> { event }
  update: (eventId, data) =>
    apiRequest(`/events/${encodeURIComponent(eventId)}`, { method: "PATCH", body: data }),

  // -> null (204 No Content)
  remove: (eventId) => apiRequest(`/events/${encodeURIComponent(eventId)}`, { method: "DELETE" }),
};
