-- AlterTable
ALTER TABLE "User" ADD COLUMN     "image" TEXT,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "primarySubject" TEXT,
    "educationalStage" TEXT,
    "academicYear" TEXT,
    "townCity" TEXT,
    "region" TEXT,
    "learningNeeds" TEXT[],
    "learningSupportTools" TEXT[],
    "learningStyle" TEXT,
    "learningGoals" TEXT,
    "challengingTopics" TEXT,
    "studyFrequency" TEXT,
    "primaryDevice" TEXT,
    "internetAccess" TEXT,
    "dataPolicyAccepted" BOOLEAN NOT NULL DEFAULT false,
    "modelImprovementConsent" BOOLEAN NOT NULL DEFAULT false,
    "dyslexiaFontEnabled" BOOLEAN NOT NULL DEFAULT false,
    "simplifiedLanguageEnabled" BOOLEAN NOT NULL DEFAULT false,
    "reducedCognitiveLoadEnabled" BOOLEAN NOT NULL DEFAULT false,
    "highContrastEnabled" BOOLEAN NOT NULL DEFAULT false,
    "textToSpeechEnabled" BOOLEAN NOT NULL DEFAULT false,
    "speechToTextEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlagiarismReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "textHash" TEXT NOT NULL,
    "originalText" TEXT NOT NULL,
    "similarityScore" DOUBLE PRECISION NOT NULL,
    "sources" JSONB NOT NULL,
    "riskLevel" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlagiarismReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "PlagiarismReport_userId_idx" ON "PlagiarismReport"("userId");

-- CreateIndex
CREATE INDEX "PlagiarismReport_textHash_idx" ON "PlagiarismReport"("textHash");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlagiarismReport" ADD CONSTRAINT "PlagiarismReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
