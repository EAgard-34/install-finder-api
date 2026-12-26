-- AlterTable
ALTER TABLE "Installer" ADD COLUMN     "contacts" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "researchedAt" TIMESTAMP(3),
ADD COLUMN     "sector" TEXT,
ADD COLUMN     "segment" TEXT NOT NULL DEFAULT 'INSTALLER',
ADD COLUMN     "siSignedAt" TIMESTAMP(3),
ADD COLUMN     "sourceUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "oppRef" TEXT,
ADD COLUMN     "oppRegisteredAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "LeadDocument" (
    "id" TEXT NOT NULL,
    "installerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TargetSearch" (
    "id" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "sector" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL,
    "items" JSONB NOT NULL DEFAULT '[]',
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "TargetSearch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TargetSearchRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TargetSearchRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeadDocument_installerId_idx" ON "LeadDocument"("installerId");

-- CreateIndex
CREATE UNIQUE INDEX "TargetSearch_country_segment_sector_key" ON "TargetSearch"("country", "segment", "sector");

-- CreateIndex
CREATE INDEX "TargetSearchRun_startedAt_idx" ON "TargetSearchRun"("startedAt");

-- AddForeignKey
ALTER TABLE "LeadDocument" ADD CONSTRAINT "LeadDocument_installerId_fkey" FOREIGN KEY ("installerId") REFERENCES "Installer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
