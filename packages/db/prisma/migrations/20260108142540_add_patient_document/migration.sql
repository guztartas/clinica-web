/*
  Warnings:

  - A unique constraint covering the columns `[clinicId,document]` on the table `Patient` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "document" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Patient_clinicId_document_key" ON "Patient"("clinicId", "document");
