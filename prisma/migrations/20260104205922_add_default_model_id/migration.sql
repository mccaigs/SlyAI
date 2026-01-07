/*
  Warnings:

  - You are about to drop the `PlanModel` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "PlanModel" DROP CONSTRAINT "PlanModel_aiModelId_fkey";

-- DropForeignKey
ALTER TABLE "PlanModel" DROP CONSTRAINT "PlanModel_planId_fkey";

-- AlterTable
ALTER TABLE "ApiProvider" ADD COLUMN     "defaultModelId" TEXT;

-- DropTable
DROP TABLE "PlanModel";
