-- AlterTable
ALTER TABLE "User" ADD COLUMN     "company" TEXT,
ADD COLUMN     "reportEmails" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "requestedAt" TIMESTAMP(3);
