-- AlterTable
ALTER TABLE "Installer" ADD COLUMN     "handedToId" TEXT,
ADD COLUMN     "profile" JSONB,
ADD COLUMN     "siTargetAt" TIMESTAMP(3),
ADD COLUMN     "stage" TEXT;

-- "Top 30 security companies" is now a badge on an installer.
UPDATE "Installer" SET "segment" = 'INSTALLER', "siTargetAt" = "updatedAt", "serverUpdatedAt" = CURRENT_TIMESTAMP WHERE "segment" = 'TOP_SI';
