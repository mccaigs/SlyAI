-- CreateTable
CREATE TABLE "DeepSearchRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "depth" TEXT NOT NULL DEFAULT 'standard',
    "sources" TEXT NOT NULL DEFAULT 'mixed',
    "citationStyle" TEXT NOT NULL DEFAULT 'apa',
    "response" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "errorMessage" TEXT,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeepSearchRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeepSearchRun_userId_idx" ON "DeepSearchRun"("userId");

-- CreateIndex
CREATE INDEX "DeepSearchRun_createdAt_idx" ON "DeepSearchRun"("createdAt");

-- CreateIndex
CREATE INDEX "DeepSearchRun_status_idx" ON "DeepSearchRun"("status");

-- AddForeignKey
ALTER TABLE "DeepSearchRun" ADD CONSTRAINT "DeepSearchRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
