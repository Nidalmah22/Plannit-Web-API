// src/services/authApi.js
// Authentication endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

export const authApi = {
  // -> { user, token, tokenType, expiresIn }
  register: ({ name, email, password }) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: { name, email, password },
      auth: false,
    }),

  // -> { user, token, tokenType, expiresIn }
  login: ({ email, password }) =>
    apiRequest("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),

  // -> { user }   (requires a valid Bearer token)
  me: () => apiRequest("/auth/me"),
};
