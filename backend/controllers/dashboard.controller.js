// controllers/dashboard.controller.js
// HTTP layer for the dashboard: call service -> send standard response.
// req.user.id comes from the verified JWT (requireAuth). Errors go to errorHandler automatically.

const dashboardService = require("../services/dashboard.service");
const { sendSuccess } = require("../utils/response");

// GET /api/dashboard
async function getDashboard(req, res) {
  const dashboard = await dashboardService.getDashboard(req.user.id);
  return sendSuccess(res, dashboard);
}

module.exports = { getDashboard };
