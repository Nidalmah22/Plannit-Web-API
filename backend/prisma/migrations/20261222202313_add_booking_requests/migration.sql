-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateTable
CREATE TABLE "BookingRequest" (
    "id" TEXT NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "eventDate" DATE NOT NULL,
    "guestCount" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "contactPhone" TEXT,
    "providerResponse" TEXT,
    "respondedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "listingTitleEn" TEXT,
    "listingTitleAr" TEXT,
    "providerName" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "listingId" TEXT,
    "providerProfileId" TEXT,

    CONSTRAINT "BookingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingRequest_customerId_createdAt_idx" ON "BookingRequest"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingRequest_providerProfileId_status_createdAt_idx" ON "BookingRequest"("providerProfileId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "BookingRequest_listingId_eventDate_idx" ON "BookingRequest"("listingId", "eventDate");

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_providerProfileId_fkey" FOREIGN KEY ("providerProfileId") REFERENCES "ProviderProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Guest count must be positive (also enforced by the API)
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_guestCount_check" CHECK ("guestCount" > 0);
