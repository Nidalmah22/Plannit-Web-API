// src/services/dashboardApi.js
// Dashboard and Event Overview endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

export const dashboardApi = {
  // -> { events, tasks, guests, budget: { byCurrency: [...] }, upcomingEvents: [...], dueTasks: [...] }
  getDashboard: () => apiRequest("/dashboard"),

  // -> { event, budget, tasks, guests, upcomingTasks: [...], recentExpenses: [...], daysUntil }
  getEventOverview: (eventId) => apiRequest(`/events/${encodeURIComponent(eventId)}/overview`),
};
