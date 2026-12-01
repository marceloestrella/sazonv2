-- CreateEnum
CREATE TYPE "DinerSessionStatus" AS ENUM ('ACTIVE', 'CLOSED');

-- AlterTable
ALTER TABLE "menu_categories" ADD COLUMN     "emoji" TEXT,
ADD COLUMN     "menuGroup" TEXT;

-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "adultsOnly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPopularDrink" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "removableIngredients" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subcategory" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tone" TEXT;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "dinerMeta" JSONB,
ADD COLUMN     "dinerRoundId" INTEGER;

-- AlterTable
ALTER TABLE "table_requests" ADD COLUMN     "dinerSessionId" TEXT,
ADD COLUMN     "guestName" TEXT,
ADD COLUMN     "payload" JSONB,
ADD COLUMN     "reason" TEXT;

-- CreateTable
CREATE TABLE "diner_sessions" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "status" "DinerSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "diner_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diner_guests" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "orderId" TEXT,

    CONSTRAINT "diner_guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diner_rounds" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "who" TEXT NOT NULL,
    "clientRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diner_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diner_settlements" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "tableRequestId" TEXT,
    "payerName" TEXT,
    "guestNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "method" TEXT NOT NULL,
    "tipPercent" INTEGER NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "tipAmount" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "collectedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diner_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "diner_sessions_tableId_status_idx" ON "diner_sessions"("tableId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "diner_guests_sessionId_name_key" ON "diner_guests"("sessionId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "diner_rounds_sessionId_clientRequestId_key" ON "diner_rounds"("sessionId", "clientRequestId");

-- CreateIndex
CREATE INDEX "diner_settlements_sessionId_idx" ON "diner_settlements"("sessionId");

-- CreateIndex
CREATE INDEX "order_items_dinerRoundId_idx" ON "order_items"("dinerRoundId");

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_dinerRoundId_fkey" FOREIGN KEY ("dinerRoundId") REFERENCES "diner_rounds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_requests" ADD CONSTRAINT "table_requests_dinerSessionId_fkey" FOREIGN KEY ("dinerSessionId") REFERENCES "diner_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diner_sessions" ADD CONSTRAINT "diner_sessions_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diner_guests" ADD CONSTRAINT "diner_guests_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "diner_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diner_rounds" ADD CONSTRAINT "diner_rounds_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "diner_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diner_settlements" ADD CONSTRAINT "diner_settlements_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "diner_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

