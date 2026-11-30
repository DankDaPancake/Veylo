-- AlterTable
ALTER TABLE "User"
ADD COLUMN "capacityKg" DECIMAL,
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "serviceArea" TEXT;

-- CreateIndex
CREATE INDEX "Shift_hubId_riderId_startsAt_endsAt_idx" ON "Shift"("hubId", "riderId", "startsAt", "endsAt");

-- PostgreSQL invariants for rider planning capacity and shift publication timestamps
ALTER TABLE "User" ADD CONSTRAINT "User_capacity_check"
  CHECK ("capacityKg" IS NULL OR ("capacityKg" > 0 AND "capacityKg" < 'Infinity'::numeric));
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_publication_check"
  CHECK (("state" = 'DRAFT' AND "publishedAt" IS NULL)
    OR ("state" IN ('PUBLISHED', 'COMPLETED') AND "publishedAt" IS NOT NULL));
