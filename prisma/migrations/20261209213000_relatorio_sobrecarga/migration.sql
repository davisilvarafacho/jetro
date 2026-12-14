CREATE INDEX "MinistryMember_role_memberId_ministryId_idx" ON "MinistryMember"("role", "memberId", "ministryId");
CREATE INDEX "CellMember_role_memberId_cellId_idx" ON "CellMember"("role", "memberId", "cellId");
