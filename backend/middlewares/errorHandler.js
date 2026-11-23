
const { Prisma } = require("@prisma/client");
const { ZodError } = require("zod");
const config = require("../config/env");
const { ApiError, ERROR_CODES } = require("../utils/ApiError");
const { sendError } = require("../utils/response");

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join(".") || null,
    message: issue.message,
  }));
}

function mapPrismaError(err) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002": {
        const target = err.meta && err.meta.target;
        const fields = target
          ? Array.isArray(target)
            ? target
            : [target]
          : undefined;

        return ApiError.conflict(
          "A record with this value already exists",
          fields ? { fields } : undefined
        );
      }

      case "P2025":
        return ApiError.notFound("Resource not found");

      case "P2003":
        return ApiError.badRequest("Related record does not exist");

      case "P2000":
        return ApiError.badRequest("A provided value is too long");

      default:
        return null;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return ApiError.badRequest("Invalid data sent to the database");
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    return new ApiError(
      503,
      ERROR_CODES.INTERNAL_ERROR,
      "Database is not reachable"
    );
  }

  return null;
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let apiError = null;

  if (err instanceof ApiError) {
    apiError = err;
  } else if (err instanceof ZodError) {
    apiError = ApiError.validation(formatZodIssues(err.issues));
  } else if (err && err.type === "entity.parse.failed") {
    apiError = ApiError.badRequest("Malformed JSON in request body");
  } else if (err && err.type === "entity.too.large") {
    apiError = new ApiError(
      413,
      ERROR_CODES.BAD_REQUEST,
      "Request body is too large"
    );
  } else {
    apiError = mapPrismaError(err);
  }

  if (!apiError) {
    console.error("Unexpected error:", err);
    apiError = ApiError.internal();

    if (!config.isProduction && err && err.message) {
      apiError.details = { debug: err.message };
    }
  } else if (apiError.statusCode >= 500) {
    console.error(err);
  }

  return sendError(
    res,
    apiError.statusCode,
    apiError.code,
    apiError.message,
    apiError.details
  );
}

module.exports = errorHandler;
