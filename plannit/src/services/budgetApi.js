
// src/services/budgetApi.js
// Budget & Expenses endpoints of the PLANNIT Express backend (Step 2.3).
// Each function returns the `data` part of the backend envelope.
// Every response that changes data includes the updated `summary`.

import { apiRequest } from "./http";

const eventPath = (eventId) => `/events/${encodeURIComponent(eventId)}`;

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

export const budgetApi = {
  getBudget: (eventId) => apiRequest(`${eventPath(eventId)}/budget`),

  setBudget: (eventId, data) =>
    apiRequest(`${eventPath(eventId)}/budget`, { method: "PUT", body: data }),

  listExpenses: (eventId, params) =>
    apiRequest(`${eventPath(eventId)}/expenses${buildQuery(params)}`),

  createExpense: (eventId, data) =>
    apiRequest(`${eventPath(eventId)}/expenses`, { method: "POST", body: data }),

  updateExpense: (eventId, expenseId, data) =>
    apiRequest(`${eventPath(eventId)}/expenses/${encodeURIComponent(expenseId)}`, {
      method: "PATCH",
      body: data,
    }),

  deleteExpense: (eventId, expenseId) =>
    apiRequest(`${eventPath(eventId)}/expenses/${encodeURIComponent(expenseId)}`, {
      method: "DELETE",
    }),
};
