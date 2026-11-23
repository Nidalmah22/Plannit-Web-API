
const { ApiError } = require("../utils/ApiError");

const PARTS = ["params", "query", "body"];

function validate(schemas = {}) {
  return (req, res, next) => {
    const validated = {};
    const issues = [];

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part] ?? {});

      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: part,
            field: issue.path.join(".") || null,
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) {
      return next(ApiError.validation(issues));
    }

    req.validated = validated;
    return next();
  };
}

module.exports = validate;
