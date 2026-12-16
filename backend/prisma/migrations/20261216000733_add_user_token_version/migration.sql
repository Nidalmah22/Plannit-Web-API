-- AlterTable
ALTER TABLE "User" ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Users who already changed their password were protected by the old passwordChangedAt check.
-- Their pre-change tokens carry no "ver" claim (read as 0), so start them at 1 to keep those tokens invalid.
UPDATE "User" SET "tokenVersion" = 1 WHERE "passwordChangedAt" IS NOT NULL;
