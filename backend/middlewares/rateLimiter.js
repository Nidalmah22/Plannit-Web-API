
const { rateLimit } = require("express-rate-limit");
const { ApiError } = require("../utils/ApiError");

function createLimiter({
  windowMs,
  limit,
  message,
  skipSuccessfulRequests = false,
}) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) => next(ApiError.tooManyRequests(message)),
  });
}

// General API requests
const generalLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: "Too many requests, please try again later",
});

// Authentication requests
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: "Too many attempts, please try again in 15 minutes",
});

// AI requests
const aiLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 10,
  message: "Too many AI requests, please wait a moment",
});

module.exports = { generalLimiter, authLimiter, aiLimiter };
