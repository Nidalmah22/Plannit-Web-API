// controllers/users.controller.js
// HTTP layer for the current user's profile: read validated input -> call service -> send response.
// req.user.id comes from the verified JWT (requireAuth). Errors go to errorHandler automatically.

const usersService = require("../services/users.service");
const { sendSuccess } = require("../utils/response");

// PATCH /api/users/me
async function updateMe(req, res) {
  const result = await usersService.updateProfile(req.user.id, req.validated.body);
  return sendSuccess(res, result, { message: "Profile updated" });
}

// PATCH /api/users/me/password
async function changePassword(req, res) {
  const result = await usersService.changePassword(req.user.id, req.validated.body);
  return sendSuccess(res, result, { message: "Password changed" });
}

module.exports = { updateMe, changePassword };
