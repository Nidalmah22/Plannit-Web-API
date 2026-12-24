
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const config = require("./config/env");
const apiRoutes = require("./routes");

const { generalLimiter } = require("./middlewares/rateLimiter");
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");

const { ApiError } = require("./utils/ApiError");
const { sendSuccess } = require("./utils/response");

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.clientUrls.includes(origin)) {
        return callback(null, true);
      }

      return callback(ApiError.forbidden("Origin not allowed"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  })
);

// Parse JSON requests.
// Marketplace listings (two descriptions + up to 10 image URLs) can exceed 10kb, so the
// provider API alone gets a larger limit. It must come first: the parser below skips
// bodies that are already parsed. Every other route keeps the 10kb limit.
app.use("/api/provider", express.json({ limit: "64kb" }));
// The chat sends recent conversation history, which in Arabic passes 10kb quickly
app.use("/api/chat", express.json({ limit: "64kb" }));
app.use(express.json({ limit: "10kb" }));

// Development logging
if (config.isDevelopment) {
  app.use(morgan("dev"));
}

// Welcome route
app.get("/", (req, res) =>
  sendSuccess(res, null, { message: "Welcome to PLANNIT Backend!" })
);

// API routes
app.use("/api", generalLimiter, apiRoutes);

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

module.exports = app;
