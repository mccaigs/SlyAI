-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SUPERADMIN';

-- AlterTable
ALTER TABLE "ApiProvider" ADD COLUMN     "apiKey" TEXT,
ADD COLUMN     "lastModelSync" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "UsageLog" ADD COLUMN     "aiModelId" TEXT,
ADD COLUMN     "costUsd" DECIMAL(10,6) NOT NULL DEFAULT 0,
ADD COLUMN     "planId" TEXT;

-- CreateTable
CREATE TABLE "AiModel" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "canonicalSlug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "contextLength" INTEGER NOT NULL,
    "supportsTools" BOOLEAN NOT NULL DEFAULT false,
    "supportsReasoning" BOOLEAN NOT NULL DEFAULT false,
    "supportsJson" BOOLEAN NOT NULL DEFAULT false,
    "supportsVision" BOOLEAN NOT NULL DEFAULT false,
    "inputPricePerM" DECIMAL(12,6) NOT NULL,
    "outputPricePerM" DECIMAL(12,6) NOT NULL,
    "rawPricing" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanModel" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "aiModelId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "maxTokens" INTEGER,
    "monthlyCapUsd" DECIMAL(10,2),
    "currentMonthUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "lastCapReset" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogPost" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "excerpt" TEXT,
    "content" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "authorId" TEXT,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogPostView" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogPostView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiModel_enabled_idx" ON "AiModel"("enabled");

-- CreateIndex
CREATE INDEX "AiModel_providerId_idx" ON "AiModel"("providerId");

-- CreateIndex
CREATE INDEX "AiModel_canonicalSlug_idx" ON "AiModel"("canonicalSlug");

-- CreateIndex
CREATE UNIQUE INDEX "AiModel_providerId_modelId_key" ON "AiModel"("providerId", "modelId");

-- CreateIndex
CREATE INDEX "PlanModel_planId_idx" ON "PlanModel"("planId");

-- CreateIndex
CREATE INDEX "PlanModel_aiModelId_idx" ON "PlanModel"("aiModelId");

-- CreateIndex
CREATE INDEX "PlanModel_priority_idx" ON "PlanModel"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "PlanModel_planId_aiModelId_key" ON "PlanModel"("planId", "aiModelId");

-- CreateIndex
CREATE UNIQUE INDEX "BlogPost_slug_key" ON "BlogPost"("slug");

-- CreateIndex
CREATE INDEX "BlogPost_published_idx" ON "BlogPost"("published");

-- CreateIndex
CREATE INDEX "BlogPost_slug_idx" ON "BlogPost"("slug");

-- CreateIndex
CREATE INDEX "BlogPostView_postId_idx" ON "BlogPostView"("postId");

-- CreateIndex
CREATE INDEX "BlogPostView_viewedAt_idx" ON "BlogPostView"("viewedAt");

-- CreateIndex
CREATE INDEX "UsageLog_planId_idx" ON "UsageLog"("planId");

-- CreateIndex
CREATE INDEX "UsageLog_aiModelId_idx" ON "UsageLog"("aiModelId");

-- AddForeignKey
ALTER TABLE "AiModel" ADD CONSTRAINT "AiModel_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanModel" ADD CONSTRAINT "PlanModel_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanModel" ADD CONSTRAINT "PlanModel_aiModelId_fkey" FOREIGN KEY ("aiModelId") REFERENCES "AiModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPostView" ADD CONSTRAINT "BlogPostView_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
