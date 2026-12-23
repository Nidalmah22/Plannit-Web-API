// utils/ApiError.js
// A predictable error type. Throw it anywhere in a route/service;
// the central error handler turns it into a clean JSON response.

const ERROR_CODES = Object.freeze({
  BAD_REQUEST: "BAD_REQUEST",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  // The account was suspended by an admin (403): the frontend signs the user out
  ACCOUNT_BLOCKED: "ACCOUNT_BLOCKED",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});

class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status (e.g. 404)
   * @param {string} code       - one of ERROR_CODES (frontend translates this)
   * @param {string} message    - human-readable English message
   * @param {any}    [details]  - optional extra info (e.g. validation field errors)
   */
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    // Marks errors we created on purpose (safe to show to the client)
    this.isOperational = true;
  }

  static badRequest(message = "Bad request", details) {
    return new ApiError(400, ERROR_CODES.BAD_REQUEST, message, details);
  }

  static validation(details, message = "Invalid input data") {
    return new ApiError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static unauthorized(message = "Authentication required") {
    return new ApiError(401, ERROR_CODES.UNAUTHORIZED, message);
  }

  static forbidden(message = "You do not have permission to do this") {
    return new ApiError(403, ERROR_CODES.FORBIDDEN, message);
  }

  static accountBlocked(message = "This account has been suspended. Please contact PLANNIT support.") {
    return new ApiError(403, ERROR_CODES.ACCOUNT_BLOCKED, message);
  }

  static notFound(message = "Resource not found") {
    return new ApiError(404, ERROR_CODES.NOT_FOUND, message);
  }

  static conflict(message = "Resource already exists", details) {
    return new ApiError(409, ERROR_CODES.CONFLICT, message, details);
  }

  static tooManyRequests(message = "Too many requests, please try again later") {
    return new ApiError(429, ERROR_CODES.RATE_LIMITED, message);
  }

  static internal(message = "Something went wrong") {
    return new ApiError(500, ERROR_CODES.INTERNAL_ERROR, message);
  }
}

module.exports = { ApiError, ERROR_CODES };