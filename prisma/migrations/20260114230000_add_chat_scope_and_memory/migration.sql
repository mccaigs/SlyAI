-- CreateEnum
CREATE TYPE "ChatScope" AS ENUM ('GLOBAL', 'PROJECT');

-- AlterTable: Add scope and memoryEnabled columns with defaults
ALTER TABLE "ChatSession" ADD COLUMN "scope" "ChatScope" NOT NULL DEFAULT 'GLOBAL';
ALTER TABLE "ChatSession" ADD COLUMN "memoryEnabled" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: Set scope based on folderId
-- folderId IS NOT NULL → PROJECT
-- folderId IS NULL → GLOBAL (already default)
UPDATE "ChatSession" SET "scope" = 'PROJECT' WHERE "folderId" IS NOT NULL;

-- CreateIndex
CREATE INDEX "ChatSession_userId_scope_idx" ON "ChatSession"("userId", "scope");

-- CreateIndex
CREATE INDEX "ChatSession_updatedAt_idx" ON "ChatSession"("updatedAt");
