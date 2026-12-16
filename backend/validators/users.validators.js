// validators/users.validators.js
// Input rules for the current user's profile and password (used with the validate middleware).
// Unknown fields (e.g. email, passwordHash) are stripped automatically, so they can never be changed here.

const { z } = require("zod");
const { nameSchema, newPasswordSchema } = require("./auth.validators");

const CITY_MAX = 80;

// Optional phone: digits, spaces, +, -, ( ); empty text becomes null (clears it).
// Same rule as guest phone numbers (validators/guests.validators.js).
const phoneSchema = z
  .string({ error: "Phone must be text" })
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const cleaned = value.replace(/\s+/g, " ");
    if (!/^[0-9+\-() ]{3,30}$/.test(cleaned) || !/\d/.test(cleaned)) {
      ctx.addIssue({
        code: "custom",
        message: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters",
      });
      return z.NEVER;
    }
    return cleaned;
  });

// Optional city: trimmed; empty text becomes null (clears it)
const citySchema = z
  .string({ error: "City must be text" })
  .trim()
  .max(CITY_MAX, `City must be at most ${CITY_MAX} characters`)
  .transform((value) => (value === "" ? null : value));

// PATCH /api/users/me (any subset, at least one field)
const updateProfileSchema = z
  .object({
    name: nameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    city: citySchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

// PATCH /api/users/me/password
// The current password is only checked for presence and length (it is verified with bcrypt);
// the new password must meet the same strength rules as registration.
const changePasswordSchema = z.object({
  currentPassword: z
    .string({ error: "Current password is required" })
    .min(1, "Current password is required")
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, { message: "Password is too long" }),
  newPassword: newPasswordSchema,
});

module.exports = {
  CITY_MAX,
  updateProfileSchema,
  changePasswordSchema,
};
