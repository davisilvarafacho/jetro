-- Store the corresponding person ID from the inChurch panel.
ALTER TABLE "Member" ADD COLUMN "inChurchId" INTEGER;
CREATE UNIQUE INDEX "Member_inChurchId_key" ON "Member"("inChurchId");
