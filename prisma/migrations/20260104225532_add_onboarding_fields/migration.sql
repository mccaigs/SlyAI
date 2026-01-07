-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "aiStyleProfile" JSONB,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "courseName" TEXT,
ADD COLUMN     "institution" TEXT,
ADD COLUMN     "onboardingData" JSONB,
ADD COLUMN     "onboardingStep" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "primaryLanguage" TEXT,
ADD COLUMN     "referencingStyle" TEXT,
ADD COLUMN     "subjects" TEXT[];

-- CreateTable
CREATE TABLE "WritingSample" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WritingSample_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WritingSample_userId_idx" ON "WritingSample"("userId");

-- AddForeignKey
ALTER TABLE "WritingSample" ADD CONSTRAINT "WritingSample_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
