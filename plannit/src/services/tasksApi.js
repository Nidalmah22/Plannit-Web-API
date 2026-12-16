// src/services/tasksApi.js
// Tasks endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.
// Every response includes the event's task `summary` ({ total, completed, pending, overdue }).

import { apiRequest } from "./http";

const tasksPath = (eventId) => `/events/${encodeURIComponent(eventId)}/tasks`;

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

export const tasksApi = {
  // params: { status?: "completed" | "pending", priority?: "LOW" | "MEDIUM" | "HIGH" }
  // -> { tasks: [...], summary }
  listTasks: (eventId, params) => apiRequest(`${tasksPath(eventId)}${buildQuery(params)}`),

  // data: { title, description?, priority?, dueDate?: "YYYY-MM-DD" | null } -> { task, summary }
  createTask: (eventId, data) => apiRequest(tasksPath(eventId), { method: "POST", body: data }),

  // data: any subset of { title, description, priority, dueDate, isCompleted } -> { task, summary }
  updateTask: (eventId, taskId, data) =>
    apiRequest(`${tasksPath(eventId)}/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      body: data,
    }),

  // -> { summary }
  deleteTask: (eventId, taskId) =>
    apiRequest(`${tasksPath(eventId)}/${encodeURIComponent(taskId)}`, { method: "DELETE" }),
};