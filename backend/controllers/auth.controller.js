// controllers/auth.controller.js
// Handles HTTP for authentication: read validated input -> call service -> send response.
// Express 5 automatically forwards errors thrown in async handlers to errorHandler,
// so no try/catch is needed here.

const authService = require("../services/auth.service");
const { sendSuccess, sendCreated } = require("../utils/response");

// POST /api/auth/register
async function register(req, res) {
  const result = await authService.register(req.validated.body);
  return sendCreated(res, result, { message: "Account created successfully" });
}

// POST /api/auth/login
async function login(req, res) {
  const result = await authService.login(req.validated.body);
  return sendSuccess(res, result, { message: "Logged in successfully" });
}

// GET /api/auth/me  (protected - req.user is set by the auth middleware in Step A6)
async function me(req, res) {
  const user = await authService.getUserById(req.user.id);
  return sendSuccess(res, { user });
}

module.exports = { register, login, me };