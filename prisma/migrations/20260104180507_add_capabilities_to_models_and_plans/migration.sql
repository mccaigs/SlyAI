-- AlterTable
ALTER TABLE "AiModel" ADD COLUMN     "supportsChat" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "supportsCode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "supportsImage" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "capabilities" JSONB NOT NULL DEFAULT '[]';
