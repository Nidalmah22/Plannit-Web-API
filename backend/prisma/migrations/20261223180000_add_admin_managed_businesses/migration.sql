-- Admin-managed businesses (businesses listed by PLANNIT admins with the owner's permission).
-- Additive only: two new enums, new audit actions, new nullable/defaulted columns, and
-- ProviderProfile.userId becomes optional. No existing row or value is changed: every
-- existing profile keeps its userId and gets managementType = 'OWNER'.

-- CreateEnum
CREATE TYPE "ProviderManagementType" AS ENUM ('OWNER', 'ADMIN_MANAGED');

-- CreateEnum
CREATE TYPE "ConsentMethod" AS ENUM ('IN_PERSON', 'PHONE', 'WRITTEN', 'EMAIL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AdminAuditAction" ADD VALUE 'BUSINESS_CREATED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'BUSINESS_UPDATED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'BUSINESS_CONSENT_RECORDED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'BUSINESS_TRANSFERRED';

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "websiteUrl" TEXT;

-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN     "adminFlags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "claimedAt" TIMESTAMP(3),
ADD COLUMN     "claimedByName" TEXT,
ADD COLUMN     "claimedIntoProfileId" TEXT,
ADD COLUMN     "consentDate" DATE,
ADD COLUMN     "consentMethod" "ConsentMethod",
ADD COLUMN     "consentNote" TEXT,
ADD COLUMN     "consentRecordedAt" TIMESTAMP(3),
ADD COLUMN     "consentRecordedById" TEXT,
ADD COLUMN     "consentRecordedByName" TEXT,
ADD COLUMN     "importKey" TEXT,
ADD COLUMN     "managementType" "ProviderManagementType" NOT NULL DEFAULT 'OWNER',
ADD COLUMN     "sourceName" TEXT,
ADD COLUMN     "sourceUrl" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ProviderProfile_importKey_key" ON "ProviderProfile"("importKey");

-- CreateIndex
CREATE INDEX "ProviderProfile_managementType_createdAt_idx" ON "ProviderProfile"("managementType", "createdAt");


-- OWNER profiles always belong to an account; ADMIN_MANAGED ones never do (no login).
ALTER TABLE "ProviderProfile" ADD CONSTRAINT "ProviderProfile_management_account_check"
  CHECK (("managementType" = 'OWNER') = ("userId" IS NOT NULL));

-- The owner's permission is recorded completely or not at all.
ALTER TABLE "ProviderProfile" ADD CONSTRAINT "ProviderProfile_consent_complete_check"
  CHECK (
    ("consentMethod" IS NULL) = ("consentDate" IS NULL)
    AND ("consentMethod" IS NULL) = ("consentRecordedAt" IS NULL)
  );

-- Consent and claims only apply to admin-managed businesses.
ALTER TABLE "ProviderProfile" ADD CONSTRAINT "ProviderProfile_managed_fields_check"
  CHECK (
    "managementType" = 'ADMIN_MANAGED'
    OR ("consentMethod" IS NULL AND "claimedAt" IS NULL AND "importKey" IS NULL)
  );
