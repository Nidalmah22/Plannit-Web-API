-- Phase 2B: give every existing PROVIDER account a ProviderProfile.
--
-- Data-only and additive:
--   - Only INSERTs into "ProviderProfile" (a table created in Phase 2A).
--   - Only for users whose role is PROVIDER and who have no profile yet.
--     CUSTOMER and ADMIN users never get a profile.
--   - No existing row of any table is updated or deleted; user roles are not touched.
--   - The business name starts as the account name; the provider can change it later.
--   - Safe to re-run: users who already have a profile are skipped (NOT EXISTS + ON CONFLICT).
--
-- Ids follow the same shape as Prisma cuid ids (25 characters, starting with "c").
-- New profiles after this migration are created by the application
-- (on provider registration, or on first use of the provider API).

INSERT INTO "ProviderProfile" ("id", "businessName", "userId", "createdAt", "updatedAt")
SELECT
  'c' || substr(md5(random()::text || clock_timestamp()::text || u."id"), 1, 24),
  u."name",
  u."id",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User" u
WHERE u."role" = 'PROVIDER'
  AND NOT EXISTS (
    SELECT 1 FROM "ProviderProfile" p WHERE p."userId" = u."id"
  )
ON CONFLICT ("userId") DO NOTHING;
