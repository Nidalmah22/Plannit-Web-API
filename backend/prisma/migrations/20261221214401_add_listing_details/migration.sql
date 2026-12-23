-- CreateEnum
CREATE TYPE "PricingType" AS ENUM ('FIXED', 'STARTING_FROM', 'PER_HOUR', 'PER_PERSON', 'CUSTOM_QUOTE');

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "area" TEXT,
ADD COLUMN     "landmark" TEXT,
ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "longitude" DECIMAL(9,6),
ADD COLUMN     "mapUrl" TEXT,
ADD COLUMN     "pricingType" "PricingType",
ADD COLUMN     "whatsappPhone" TEXT,
ALTER COLUMN "titleEn" DROP NOT NULL,
ALTER COLUMN "titleAr" DROP NOT NULL,
ALTER COLUMN "city" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Listing_city_area_idx" ON "Listing"("city", "area");

-- CreateIndex
CREATE INDEX "Listing_priceAmount_idx" ON "Listing"("priceAmount");
