-- CreateEnum
CREATE TYPE "ShiftState" AS ENUM ('DRAFT', 'PUBLISHED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AttemptState" AS ENUM ('STARTED', 'ARRIVED', 'SUCCESSFUL', 'FAILED', 'ABORTED');

-- CreateEnum
CREATE TYPE "FailureReason" AS ENUM ('UNREACHABLE', 'REFUSED', 'WRONG_OR_UNLOCATABLE_ADDRESS', 'UNSAFE_ACCESS', 'OTHER');

-- AlterTable
ALTER TABLE "User"
ADD COLUMN "capacityKg" DECIMAL,
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "serviceArea" TEXT;

-- CreateTable
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "riderId" TEXT NOT NULL,
    "state" "ShiftState" NOT NULL DEFAULT 'DRAFT',
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "capacityKg" DECIMAL NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftStop" (
    "id" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "releasedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryAttempt" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "stopId" TEXT NOT NULL,
    "riderId" TEXT NOT NULL,
    "state" "AttemptState" NOT NULL DEFAULT 'STARTED',
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arrivedAt" TIMESTAMPTZ(3),
    "finishedAt" TIMESTAMPTZ(3),
    "outcomeReason" "FailureReason",
    "outcomeComment" TEXT,
    "proofRef" TEXT,
    "proofMediaType" TEXT,
    "clientRequestId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Shift_hubId_state_startsAt_idx" ON "Shift"("hubId", "state", "startsAt");

-- CreateIndex
CREATE INDEX "Shift_hubId_riderId_startsAt_endsAt_idx" ON "Shift"("hubId", "riderId", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "ShiftStop_shiftId_sequence_idx" ON "ShiftStop"("shiftId", "sequence");

-- CreateIndex
CREATE INDEX "ShiftStop_orderId_idx" ON "ShiftStop"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryAttempt_riderId_orderId_clientRequestId_key" ON "DeliveryAttempt"("riderId", "orderId", "clientRequestId");

-- CreateIndex
CREATE INDEX "DeliveryAttempt_orderId_startedAt_idx" ON "DeliveryAttempt"("orderId", "startedAt");

-- CreateIndex
CREATE INDEX "DeliveryAttempt_shiftId_stopId_idx" ON "DeliveryAttempt"("shiftId", "stopId");

-- Partial unique invariants for live shift stops and single active delivery attempt per order
CREATE UNIQUE INDEX "ShiftStop_live_orderId_key" ON "ShiftStop"("orderId") WHERE "releasedAt" IS NULL;
CREATE UNIQUE INDEX "ShiftStop_live_shiftId_sequence_key" ON "ShiftStop"("shiftId", "sequence") WHERE "releasedAt" IS NULL;
CREATE UNIQUE INDEX "DeliveryAttempt_active_orderId_key" ON "DeliveryAttempt"("orderId") WHERE "state" IN ('STARTED', 'ARRIVED');

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftStop" ADD CONSTRAINT "ShiftStop_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftStop" ADD CONSTRAINT "ShiftStop_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_stopId_fkey" FOREIGN KEY ("stopId") REFERENCES "ShiftStop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PostgreSQL invariants for rider planning capacity, shift windows, and stop sequence
ALTER TABLE "User" ADD CONSTRAINT "User_capacity_check"
  CHECK ("capacityKg" IS NULL OR ("capacityKg" > 0 AND "capacityKg" < 'Infinity'::numeric));
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_fields_check"
  CHECK ("endsAt" > "startsAt" AND "capacityKg" > 0 AND "capacityKg" < 'Infinity'::numeric AND "version" > 0);
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_publication_check"
  CHECK (("state" = 'DRAFT' AND "publishedAt" IS NULL)
    OR ("state" IN ('PUBLISHED', 'COMPLETED') AND "publishedAt" IS NOT NULL));
ALTER TABLE "ShiftStop" ADD CONSTRAINT "ShiftStop_fields_check"
  CHECK ("sequence" > 0 AND "version" > 0);
