// src/services/http.js
// Shared HTTP client for the PLANNIT Express backend.
// - Adds the base URL and the "Authorization: Bearer <token>" header
// - Unwraps the backend envelope { success, data } and returns `data`
// - Turns { success: false, error: { code, message, details } } into an ApiError
// - Calls a global handler on 401 so the app can log the user out

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:5000").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 20000;
const TOKEN_KEY = "plannit_token";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN_ERROR", details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ---- Token storage (Bearer token, approved decision) ----
export const tokenStorage = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Ignore storage errors (e.g. private mode)
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};

// ---- Global 401 handler (registered by AuthContext) ----
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
}

async function fetchWithTimeout(url, options, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call the Express API.
 * @param {string} path  - path after /api, e.g. "/auth/login"
 * @param {{ method?: string, body?: any, auth?: boolean, timeout?: number, withMeta?: boolean }} [options]
 * @returns {Promise<any>} the `data` field of a successful response (null for 204);
 *   with `withMeta: true`, `{ data, meta }` instead (meta: pagination/counts, or null)
 * @throws {ApiError}
 */
export async function apiRequest(
  path,
  { method = "GET", body, auth = true, timeout = REQUEST_TIMEOUT_MS, withMeta = false } = {}
) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const token = auth ? tokenStorage.get() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetchWithTimeout(
      `${BACKEND_URL}/api${path}`,
      {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
      timeout
    );
  } catch (err) {
    const timedOut = err?.name === "AbortError";
    throw new ApiError(timedOut ? "The server took too long to respond" : "Cannot reach the server", {
      status: 0,
      code: timedOut ? "TIMEOUT" : "NETWORK_ERROR",
    });
  }

  if (response.status === 204) return null;

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.success !== true) {
    const error = payload?.error || {};
    const apiError = new ApiError(error.message || `Request failed (${response.status})`, {
      status: response.status,
      code: error.code || "UNKNOWN_ERROR",
      details: error.details,
    });

    // A token was sent but rejected -> session is no longer valid.
    // Also when the account was suspended by an admin (403 ACCOUNT_BLOCKED).
    const sessionEnded = response.status === 401 || error.code === "ACCOUNT_BLOCKED";
    if (sessionEnded && token && unauthorizedHandler) {
      unauthorizedHandler(apiError);
    }
    throw apiError;
  }

  return withMeta ? { data: payload.data, meta: payload.meta ?? null } : payload.data;
}
