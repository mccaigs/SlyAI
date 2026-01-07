-- DropForeignKey
ALTER TABLE "WritingSample" DROP CONSTRAINT "WritingSample_userId_fkey";

-- AlterTable
ALTER TABLE "WritingSample" ADD COLUMN     "wordCount" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "fileUrl" DROP NOT NULL;

-- CreateTable
CREATE TABLE "AIWritingProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "spellingConvention" TEXT NOT NULL,
    "formalityScore" DOUBLE PRECISION NOT NULL,
    "sentenceComplexity" DOUBLE PRECISION NOT NULL,
    "vocabularyLevel" DOUBLE PRECISION NOT NULL,
    "passiveVoiceRatio" DOUBLE PRECISION NOT NULL,
    "toneDescriptor" TEXT NOT NULL,
    "structuralPatterns" TEXT[],
    "avgSentenceLength" DOUBLE PRECISION NOT NULL,
    "avgParagraphLength" DOUBLE PRECISION NOT NULL,
    "avgWordLength" DOUBLE PRECISION NOT NULL,
    "consistencyScore" DOUBLE PRECISION NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "styleEmbedding" JSONB,
    "sampleCount" INTEGER NOT NULL DEFAULT 0,
    "totalWordCount" INTEGER NOT NULL DEFAULT 0,
    "analysedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AIWritingProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AIWritingProfile_userId_key" ON "AIWritingProfile"("userId");

-- CreateIndex
CREATE INDEX "AIWritingProfile_userId_idx" ON "AIWritingProfile"("userId");

-- AddForeignKey
ALTER TABLE "WritingSample" ADD CONSTRAINT "WritingSample_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIWritingProfile" ADD CONSTRAINT "AIWritingProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
