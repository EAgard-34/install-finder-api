-- What kind of company it is, who worked that out, and hand-over to Engineeric
ALTER TABLE "Installer" ADD COLUMN "kindBy" TEXT;
ALTER TABLE "Installer" ADD COLUMN "googleType" TEXT;
ALTER TABLE "Installer" ADD COLUMN "engineericSentAt" TIMESTAMP(3);
