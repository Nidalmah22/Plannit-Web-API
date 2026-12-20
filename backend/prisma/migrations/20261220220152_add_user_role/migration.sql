-- Phase 1: database-backed roles.
-- Additive only: no data is changed or deleted. Every existing user receives the
-- default role CUSTOMER. ADMIN is never assigned by this migration.

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'PROVIDER', 'ADMIN');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "role" "Role" NOT NULL DEFAULT 'CUSTOMER';
