// utils/response.js
// Helpers so every successful response has the same shape:
//   { success: true, data, message?, meta? }
// and every error response has:
//   { success: false, error: { code, message, details? } }

function sendSuccess(res, data = null, { statusCode = 200, message, meta } = {}) {
  const body = { success: true, data };
  if (message) body.message = message;
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

function sendCreated(res, data = null, options = {}) {
  return sendSuccess(res, data, { ...options, statusCode: 201 });
}

function sendNoContent(res) {
  return res.status(204).end();
}

function sendError(res, statusCode, code, message, details) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(statusCode).json({ success: false, error });
}

// Builds the "meta" object for paginated lists.
function buildPaginationMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

module.exports = {
  sendSuccess,
  sendCreated,
  sendNoContent,
  sendError,
  buildPaginationMeta,
};