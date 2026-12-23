// validators/auth.validators.js
// Input rules for authentication endpoints (used with the validate middleware).
// Unknown fields are stripped automatically, so users can't inject extra data.

const { z } = require("zod");

// bcrypt only uses the first 72 BYTES of a password.
// Arabic characters take 2 bytes each, so we check bytes, not characters.
const MAX_PASSWORD_BYTES = 72;
const fitsBcryptLimit = (value) => Buffer.byteLength(value, "utf8") <= MAX_PASSWORD_BYTES;

const nameSchema = z
  .string({ error: "Name is required" })
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name must be at most 60 characters");

// Emails are trimmed and lower-cased, so "Ali@X.com " and "ali@x.com" are the same account.
const emailSchema = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .pipe(z.email({ error: "Please enter a valid email address" }));

// Passwords are NOT trimmed: spaces are allowed and kept as typed.
const newPasswordSchema = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .refine(fitsBcryptLimit, { message: "Password is too long" })
  .refine((value) => /\p{L}/u.test(value), {
    message: "Password must contain at least one letter",
  })
  .refine((value) => /\p{Nd}/u.test(value), {
    message: "Password must contain at least one number",
  });

// Login only checks that a password was sent; strength rules apply at registration.
const loginPasswordSchema = z
  .string({ error: "Password is required" })
  .min(1, "Password is required")
  .refine(fitsBcryptLimit, { message: "Password is too long" });

// Account types a user may choose when registering. ADMIN is deliberately NOT here:
// it can never be requested by the client. Any "role" field in the body is stripped.
const SELF_SERVICE_ACCOUNT_TYPES = ["customer", "provider"];

const accountTypeSchema = z
  .enum(SELF_SERVICE_ACCOUNT_TYPES, {
    error: "Account type must be either customer or provider",
  })
  .default("customer");

// Optional business name for provider accounts (ignored for customers).
// When missing, the provider profile starts with the account name.
const businessNameSchema = z
  .string({ error: "Business name must be text" })
  .trim()
  .max(120, "Business name must be at most 120 characters")
  .transform((value) => (value === "" ? undefined : value))
  .pipe(z.string().min(2, "Business name must be at least 2 characters").optional());

const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
  accountType: accountTypeSchema,
  businessName: businessNameSchema.optional(),
});

const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

module.exports = {
  registerSchema,
  loginSchema,
  businessNameSchema,
  SELF_SERVICE_ACCOUNT_TYPES,
  // exported for reuse later (profile update, change password)
  nameSchema,
  emailSchema,
  newPasswordSchema,
};