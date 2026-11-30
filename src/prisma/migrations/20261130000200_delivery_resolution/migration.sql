BEGIN;
-- CreateEnum
CREATE TYPE "ResolutionKind" AS ENUM ('REDISPATCH', 'TERMINAL_CLOSE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'DELIVERED';
ALTER TYPE "OrderStatus" ADD VALUE 'CLOSED';

-- AlterTable
ALTER TABLE "DeliveryAttempt" ADD COLUMN     "failureComment" TEXT,
ADD COLUMN     "failureReason" TEXT;

-- CreateTable
CREATE TABLE "DeliveryProof" (
    "attemptId" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "DeliveryProof_pkey" PRIMARY KEY ("attemptId")
);

-- CreateTable
CREATE TABLE "FailureResolution" (
    "attemptId" TEXT NOT NULL,
    "decision" "ResolutionKind" NOT NULL,
    "dispatcherId" TEXT NOT NULL,
    "decidedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "destinationStopId" TEXT,

    CONSTRAINT "FailureResolution_pkey" PRIMARY KEY ("attemptId")
);

-- CreateTable
CREATE TABLE "PublishedGuide" (
    "hubId" TEXT NOT NULL,
    "addressKey" TEXT NOT NULL,
    "guidance" TEXT NOT NULL,

    CONSTRAINT "PublishedGuide_pkey" PRIMARY KEY ("hubId","addressKey")
);

-- CreateIndex
CREATE UNIQUE INDEX "FailureResolution_destinationStopId_key" ON "FailureResolution"("destinationStopId");

-- AddForeignKey
ALTER TABLE "DeliveryProof" ADD CONSTRAINT "DeliveryProof_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "DeliveryAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FailureResolution" ADD CONSTRAINT "FailureResolution_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "DeliveryAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FailureResolution" ADD CONSTRAINT "FailureResolution_dispatcherId_fkey" FOREIGN KEY ("dispatcherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FailureResolution" ADD CONSTRAINT "FailureResolution_destinationStopId_fkey" FOREIGN KEY ("destinationStopId") REFERENCES "ShiftStop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublishedGuide" ADD CONSTRAINT "PublishedGuide_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Order" DROP CONSTRAINT "Order_cancellation_check",
  ADD CONSTRAINT "Order_cancellation_check" CHECK (
    ("status" <> 'CANCELLED' AND cancellation_reason IS NULL)
    OR ("status" = 'CANCELLED' AND cancellation_reason IS NOT NULL AND char_length(btrim(cancellation_reason)) BETWEEN 5 AND 300)
  );
ALTER TABLE "FailureResolution" ADD CHECK (
  (decision = 'TERMINAL_CLOSE' AND reason IS NOT NULL AND length(btrim(reason)) > 0 AND "destinationStopId" IS NULL)
  OR (decision = 'REDISPATCH' AND "destinationStopId" IS NOT NULL AND reason IS NULL)
);
ALTER TABLE "DeliveryProof" ADD CHECK (octet_length(bytes) BETWEEN 1 AND 5000000 AND "mediaType" IN ('image/jpeg','image/png'));
CREATE INDEX "DeliveryAttempt_order_time" ON "DeliveryAttempt" ("orderId","startedAt");
COMMIT;
