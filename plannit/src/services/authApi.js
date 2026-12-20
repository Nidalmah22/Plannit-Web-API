// src/services/authApi.js
// Authentication endpoints of the PLANNIT Express backend.
// Each function returns the `data` part of the backend envelope.

import { apiRequest } from "./http";

export const authApi = {
  // -> { user, token, tokenType, expiresIn }
  // accountType: "customer" | "provider" (the server decides the actual role; ADMIN is never possible)
  register: ({ name, email, password, accountType = "customer" }) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: { name, email, password, accountType },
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
