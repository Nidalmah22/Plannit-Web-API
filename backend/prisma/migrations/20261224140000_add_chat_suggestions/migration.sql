-- The listings shown under a chat answer (additive only: one new column).

-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "suggestions" JSONB;
