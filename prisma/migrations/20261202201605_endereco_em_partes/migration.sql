/*
  Warnings:

  - You are about to drop the column `address` on the `Member` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Member" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cpf" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT,
    "cep" TEXT,
    "state" TEXT,
    "city" TEXT,
    "neighborhood" TEXT,
    "street" TEXT,
    "number" TEXT,
    "complement" TEXT,
    "religion" TEXT,
    "birthDate" DATETIME,
    "conversionDate" DATETIME,
    "married" BOOLEAN,
    "hasChildren" BOOLEAN,
    "notes" TEXT,
    "parcaId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Member_parcaId_fkey" FOREIGN KEY ("parcaId") REFERENCES "Member" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Member" ("birthDate", "conversionDate", "cpf", "createdAt", "firstName", "hasChildren", "id", "lastName", "married", "notes", "parcaId", "phone", "religion", "updatedAt") SELECT "birthDate", "conversionDate", "cpf", "createdAt", "firstName", "hasChildren", "id", "lastName", "married", "notes", "parcaId", "phone", "religion", "updatedAt" FROM "Member";
DROP TABLE "Member";
ALTER TABLE "new_Member" RENAME TO "Member";
CREATE UNIQUE INDEX "Member_cpf_key" ON "Member"("cpf");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
