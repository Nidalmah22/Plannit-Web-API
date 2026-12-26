// config/env.js
// Loads environment variables once, validates them, and exports a
// read-only configuration object for the rest of the app.
// If anything is missing or invalid, the process stops with a clear message.

const path = require("path");
const dotenv = require("dotenv");
const { z } = require("zod");

// Always load backend/.env, no matter which folder the app is started from.
// "quiet" disables dotenv's startup log line.
dotenv.config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  PORT: z.coerce
    .number()
    .int("PORT must be a whole number")
    .min(1, "PORT must be between 1 and 65535")
    .max(65535, "PORT must be between 1 and 65535")
    .default(5000),

  DATABASE_URL: z
    .string({ error: "DATABASE_URL is required" })
    .refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: "DATABASE_URL must start with postgresql:// or postgres://",
    }),

  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required" })
    .min(32, "JWT_SECRET must be at least 32 characters long"),

  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+(s|m|h|d)?$/, "JWT_EXPIRES_IN must look like 15m, 12h, 1d or 7d")
    .default("1d"),

  // Comma-separated list of allowed frontend origins -> array of clean origins
  CLIENT_URL: z
    .string({ error: "CLIENT_URL is required" })
    .transform((value, ctx) => {
      const entries = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      if (entries.length === 0) {
        ctx.addIssue({ code: "custom", message: "CLIENT_URL must contain at least one URL" });
        return z.NEVER;
      }

      const origins = [];
      for (const entry of entries) {
        let parsed;
        try {
          parsed = new URL(entry);
        } catch {
          ctx.addIssue({ code: "custom", message: `"${entry}" is not a valid URL` });
          return z.NEVER;
        }
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          ctx.addIssue({ code: "custom", message: `"${entry}" must start with http:// or https://` });
          return z.NEVER;
        }
        // .origin removes paths and trailing slashes, which CORS requires
        origins.push(parsed.origin);
      }

      return [...new Set(origins)];
    }),

  // How many proxies sit in front of the server (hosting platforms usually add 1)
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).optional(),

  // AI chat providers: each one is used only when its key is set (order: Groq, Gemini, Cloudflare)
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODELS: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODELS: z.string().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  CLOUDFLARE_MODELS: z.string().optional(),
});

// Read only the variables we know about, trim them,
// and treat empty values ("KEY=") as "not set".
const rawEnv = {};
for (const key of Object.keys(envSchema.shape)) {
  const value = process.env[key];
  rawEnv[key] = typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

const result = envSchema.safeParse(rawEnv);

if (!result.success) {
  // Only variable names and messages are printed, never the values.
  console.error("\n❌ Invalid environment configuration (check your .env file):");
  for (const issue of result.error.issues) {
    const name = issue.path.join(".") || "(unknown)";
    console.error(`   - ${name}: ${issue.message}`);
  }
  console.error("");
  process.exit(1);
}

const env = result.data;

const config = Object.freeze({
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  isDevelopment: env.NODE_ENV === "development",
  isTest: env.NODE_ENV === "test",
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  jwt: Object.freeze({
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  }),
  clientUrls: Object.freeze(env.CLIENT_URL),
  trustProxy: env.TRUST_PROXY || 0,
  ai: Object.freeze({
    groqApiKey: env.GROQ_API_KEY,
    groqModels: env.GROQ_MODELS,
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModels: env.GEMINI_MODELS,
    cloudflareAccountId: env.CLOUDFLARE_ACCOUNT_ID,
    cloudflareApiToken: env.CLOUDFLARE_API_TOKEN,
    cloudflareModels: env.CLOUDFLARE_MODELS,
  }),
});

module.exports = config;