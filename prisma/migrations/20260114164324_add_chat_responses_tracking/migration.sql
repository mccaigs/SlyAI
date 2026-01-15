-- AlterTable
ALTER TABLE "PlanLimits" ADD COLUMN     "chatResponsesPerMonth" INTEGER NOT NULL DEFAULT 100;

-- AlterTable
ALTER TABLE "UserUsage" ADD COLUMN     "chatResponsesUsed" INTEGER NOT NULL DEFAULT 0;
