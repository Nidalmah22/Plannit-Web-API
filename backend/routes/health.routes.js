
const express = require("express");
const { prisma } = require("../lib/prisma");
const { ERROR_CODES } = require("../utils/ApiError");
const { sendSuccess, sendError } = require("../utils/response");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return sendSuccess(
      res,
      {
        status: "ok",
        database: "connected",
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      { message: "PLANNIT server is running!" }
    );
  } catch (error) {
    console.error("Health check - database error:", error.message);

    return sendError(
      res,
      503,
      ERROR_CODES.INTERNAL_ERROR,
      "Database is not reachable"
    );
  }
});

module.exports = router;
