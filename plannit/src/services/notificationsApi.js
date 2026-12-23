// src/services/notificationsApi.js
// In-app notification endpoints of the PLANNIT Express backend (/api/notifications).
// Every call needs a signed-in user; the backend only ever returns or changes that user's own
// notifications. Nothing here sends a user id.

import { apiRequest } from "./http";

export const notificationsApi = {
  // { page?, limit? } -> { data: { notifications }, meta: { page, limit, total, totalPages, unreadCount } }
  list: ({ page = 1, limit = 10 } = {}) =>
    apiRequest(`/notifications?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`, {
      withMeta: true,
    }),

  // -> { unreadCount }
  unreadCount: () => apiRequest("/notifications/unread-count"),

  // -> { notification, unreadCount }
  markRead: (notificationId) =>
    apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" }),

  // -> { updated, unreadCount }
  markAllRead: () => apiRequest("/notifications/read-all", { method: "PATCH" }),
};
