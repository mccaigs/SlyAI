-- AlterTable
ALTER TABLE "PlanLimits" ADD COLUMN     "tokenAllocationMode" TEXT NOT NULL DEFAULT 'total_pool',
ADD COLUMN     "tokenRefillDay" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "totalDailyTokens" INTEGER,
ADD COLUMN     "totalMonthlyTokens" INTEGER;

-- AlterTable
ALTER TABLE "PlanModel" ADD COLUMN     "dailyTokenLimit" INTEGER,
ADD COLUMN     "monthlyTokenLimit" INTEGER;
