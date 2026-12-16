// src/services/usersApi.js
// Current-user endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

export const usersApi = {
  // data: any subset of { name, phone, city } (empty phone/city clears it) -> { user }
  updateMe: (data) => apiRequest("/users/me", { method: "PATCH", body: data }),

  // data: { currentPassword, newPassword } -> { user, token, tokenType, expiresIn }
  // The returned token replaces the stored one; older tokens stop working.
  changePassword: ({ currentPassword, newPassword }) =>
    apiRequest("/users/me/password", {
      method: "PATCH",
      body: { currentPassword, newPassword },
    }),
};
