-- What the AI planner remembers about each account's event (additive only: one new table, one new column).

-- CreateTable
CREATE TABLE "ChatEventMemory" (
    "userId" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatEventMemory_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "ChatEventMemory" ADD CONSTRAINT "ChatEventMemory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "updates" JSONB;
