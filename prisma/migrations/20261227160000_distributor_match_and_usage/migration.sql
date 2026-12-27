-- AlterTable
ALTER TABLE "Installer" ADD COLUMN     "distributorId" TEXT,
ADD COLUMN     "distributorLocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "geoKey" TEXT,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Distributor" ADD COLUMN     "address" TEXT,
ADD COLUMN     "area" TEXT,
ADD COLUMN     "geoKey" TEXT,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "ApiUsage" (
    "meter" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiUsage_pkey" PRIMARY KEY ("meter","month")
);

-- CreateIndex
CREATE INDEX "Installer_distributorId_idx" ON "Installer"("distributorId");
