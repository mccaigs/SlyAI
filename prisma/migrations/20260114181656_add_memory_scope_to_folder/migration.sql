-- CreateEnum
CREATE TYPE "MemoryScope" AS ENUM ('PROJECT_ONLY', 'GLOBAL');

-- AlterTable
ALTER TABLE "Folder" ADD COLUMN     "memoryScope" "MemoryScope" NOT NULL DEFAULT 'PROJECT_ONLY';
