BEGIN;

-- CreateEnum
CREATE TYPE "ShiftState" AS ENUM ('DRAFT', 'PUBLISHED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AttemptState" AS ENUM ('STARTED', 'ARRIVED', 'SUCCESSFUL', 'FAILED', 'ABORTED');

-- CreateTable
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "riderId" TEXT NOT NULL,
    "state" "ShiftState" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    "capacityKg" DECIMAL NOT NULL,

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

    CONSTRAINT "ShiftStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryAttempt" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "riderId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "stopId" TEXT NOT NULL,
    "state" "AttemptState" NOT NULL DEFAULT 'STARTED',
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arrivedAt" TIMESTAMPTZ(3),
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "DeliveryAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StartReceipt" (
    "riderId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "clientRequestId" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,

    CONSTRAINT "StartReceipt_pkey" PRIMARY KEY ("riderId","orderId","clientRequestId")
);

-- CreateIndex
CREATE INDEX "Shift_hubId_riderId_state_startsAt_idx" ON "Shift"("hubId", "riderId", "state", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftStop_id_shiftId_orderId_key" ON "ShiftStop"("id", "shiftId", "orderId");

-- CreateIndex
CREATE INDEX "DeliveryAttempt_stopId_startedAt_idx" ON "DeliveryAttempt"("stopId", "startedAt");

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftStop" ADD CONSTRAINT "ShiftStop_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftStop" ADD CONSTRAINT "ShiftStop_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAttempt" ADD CONSTRAINT "DeliveryAttempt_stopId_shiftId_orderId_fkey" FOREIGN KEY ("stopId", "shiftId", "orderId") REFERENCES "ShiftStop"("id", "shiftId", "orderId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "StartReceipt" ADD CONSTRAINT "StartReceipt_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "DeliveryAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "ShiftStop_live_sequence" ON "ShiftStop" ("shiftId", "sequence") WHERE "releasedAt" IS NULL;
CREATE UNIQUE INDEX "ShiftStop_live_order" ON "ShiftStop" ("orderId") WHERE "releasedAt" IS NULL;
CREATE UNIQUE INDEX "DeliveryAttempt_one_active_order" ON "DeliveryAttempt" ("orderId") WHERE "state" IN ('STARTED', 'ARRIVED');
ALTER TABLE "ShiftStop" ADD CHECK ("sequence" > 0 AND "version" > 0);
ALTER TABLE "Shift" ADD CHECK ("version" > 0 AND "endsAt" > "startsAt" AND "capacityKg" > 0);
COMMIT;
