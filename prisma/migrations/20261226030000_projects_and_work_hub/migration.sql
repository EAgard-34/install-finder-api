-- AlterTable
ALTER TABLE "Installer" ADD COLUMN     "businessVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "businessVerifiedSource" TEXT;

-- CreateTable
CREATE TABLE "Specifier" (
    "id" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "firm" TEXT NOT NULL,
    "contactName" TEXT,
    "jobTitle" TEXT,
    "role" TEXT NOT NULL DEFAULT 'SECURITY_CONSULTANT',
    "stage" TEXT NOT NULL DEFAULT 'IDENTIFIED',
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Specifier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "client" TEXT,
    "location" TEXT,
    "source" TEXT NOT NULL DEFAULT 'PRIVATE',
    "tenderRef" TEXT,
    "tenderUrl" TEXT,
    "closingDate" TIMESTAMP(3),
    "size" TEXT NOT NULL DEFAULT 'MEDIUM',
    "estValueUsd" INTEGER,
    "stage" TEXT NOT NULL DEFAULT 'DESIGN',
    "specifierId" TEXT,
    "siInstallerId" TEXT,
    "distributorId" TEXT,
    "handedOffAt" TIMESTAMP(3),
    "protectedUntil" TIMESTAMP(3),
    "lostReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectStageEvent" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectStageEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "remindMinutes" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "location" TEXT,
    "installerId" TEXT,
    "projectId" TEXT,
    "specifierId" TEXT,
    "waGroupId" TEXT,
    "message" TEXT,
    "notes" TEXT,
    "outcome" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kpi" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "name" TEXT,
    "manualValue" INTEGER,
    "manualPeriod" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Kpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaGroup" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "inviteUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "WaGroup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Specifier_serverUpdatedAt_idx" ON "Specifier"("serverUpdatedAt");
CREATE INDEX "Specifier_country_idx" ON "Specifier"("country");
CREATE INDEX "Project_serverUpdatedAt_idx" ON "Project"("serverUpdatedAt");
CREATE INDEX "Project_country_idx" ON "Project"("country");
CREATE INDEX "Project_stage_idx" ON "Project"("stage");
CREATE INDEX "ProjectStageEvent_stage_at_idx" ON "ProjectStageEvent"("stage", "at");
CREATE UNIQUE INDEX "ProjectStageEvent_projectId_stage_key" ON "ProjectStageEvent"("projectId", "stage");
CREATE INDEX "Activity_userId_serverUpdatedAt_idx" ON "Activity"("userId", "serverUpdatedAt");
CREATE INDEX "Activity_userId_status_completedAt_idx" ON "Activity"("userId", "status", "completedAt");
CREATE INDEX "Kpi_userId_serverUpdatedAt_idx" ON "Kpi"("userId", "serverUpdatedAt");
CREATE INDEX "WaGroup_userId_serverUpdatedAt_idx" ON "WaGroup"("userId", "serverUpdatedAt");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_specifierId_fkey" FOREIGN KEY ("specifierId") REFERENCES "Specifier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_siInstallerId_fkey" FOREIGN KEY ("siInstallerId") REFERENCES "Installer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Distributor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
