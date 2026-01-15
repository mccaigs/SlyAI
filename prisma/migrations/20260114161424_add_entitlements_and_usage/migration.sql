-- AlterTable
ALTER TABLE "PlanLimits" ADD COLUMN     "academicRunsPerMonth" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "agentInvocationsPerMonth" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "asnSendEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "deepSearchEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "fileUploadsPerMonth" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "groupAiInteractionsPerMonth" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "maxCustomAgents" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "maxStudyGroups" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "maxWorkspaces" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "plagiarismChecksPerMonth" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "studyGroupsEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "studyPlansPerMonth" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "styleAnalyserEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "styleAnalysisPerMonth" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "workspacesEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT,
    "color" TEXT,
    "systemPrompt" TEXT NOT NULL,
    "welcomeMessage" TEXT,
    "tone" TEXT NOT NULL DEFAULT 'friendly',
    "academicLevel" TEXT NOT NULL DEFAULT 'undergraduate',
    "allowedTools" TEXT[] DEFAULT ARRAY['chat']::TEXT[],
    "category" TEXT NOT NULL DEFAULT 'general',
    "tags" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'active',
    "isPrebuilt" BOOLEAN NOT NULL DEFAULT false,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Agent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentSession" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "toolCalls" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentWorkspaceLink" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentWorkspaceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentGroupLink" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "addedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentGroupLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "fileUploadsUsed" INTEGER NOT NULL DEFAULT 0,
    "storageUsedBytes" INTEGER NOT NULL DEFAULT 0,
    "academicRunsUsed" INTEGER NOT NULL DEFAULT 0,
    "plagiarismChecksUsed" INTEGER NOT NULL DEFAULT 0,
    "studyPlansUsed" INTEGER NOT NULL DEFAULT 0,
    "agentInvocationsUsed" INTEGER NOT NULL DEFAULT 0,
    "groupAiInteractionsUsed" INTEGER NOT NULL DEFAULT 0,
    "styleAnalysisUsed" INTEGER NOT NULL DEFAULT 0,
    "searchCreditsUsed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastResetAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserUsage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Agent_slug_key" ON "Agent"("slug");

-- CreateIndex
CREATE INDEX "Agent_userId_idx" ON "Agent"("userId");

-- CreateIndex
CREATE INDEX "Agent_status_idx" ON "Agent"("status");

-- CreateIndex
CREATE INDEX "Agent_isPrebuilt_idx" ON "Agent"("isPrebuilt");

-- CreateIndex
CREATE INDEX "Agent_category_idx" ON "Agent"("category");

-- CreateIndex
CREATE INDEX "Agent_slug_idx" ON "Agent"("slug");

-- CreateIndex
CREATE INDEX "AgentSession_agentId_idx" ON "AgentSession"("agentId");

-- CreateIndex
CREATE INDEX "AgentSession_userId_idx" ON "AgentSession"("userId");

-- CreateIndex
CREATE INDEX "AgentSession_updatedAt_idx" ON "AgentSession"("updatedAt");

-- CreateIndex
CREATE INDEX "AgentMessage_sessionId_idx" ON "AgentMessage"("sessionId");

-- CreateIndex
CREATE INDEX "AgentMessage_createdAt_idx" ON "AgentMessage"("createdAt");

-- CreateIndex
CREATE INDEX "AgentWorkspaceLink_workspaceId_idx" ON "AgentWorkspaceLink"("workspaceId");

-- CreateIndex
CREATE INDEX "AgentWorkspaceLink_userId_idx" ON "AgentWorkspaceLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentWorkspaceLink_agentId_workspaceId_key" ON "AgentWorkspaceLink"("agentId", "workspaceId");

-- CreateIndex
CREATE INDEX "AgentGroupLink_groupId_idx" ON "AgentGroupLink"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentGroupLink_agentId_groupId_key" ON "AgentGroupLink"("agentId", "groupId");

-- CreateIndex
CREATE UNIQUE INDEX "UserUsage_userId_key" ON "UserUsage"("userId");

-- CreateIndex
CREATE INDEX "UserUsage_userId_idx" ON "UserUsage"("userId");

-- CreateIndex
CREATE INDEX "UserUsage_periodEnd_idx" ON "UserUsage"("periodEnd");

-- AddForeignKey
ALTER TABLE "Agent" ADD CONSTRAINT "Agent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentSession" ADD CONSTRAINT "AgentSession_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentMessage" ADD CONSTRAINT "AgentMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AgentSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentWorkspaceLink" ADD CONSTRAINT "AgentWorkspaceLink_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentGroupLink" ADD CONSTRAINT "AgentGroupLink_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentGroupLink" ADD CONSTRAINT "AgentGroupLink_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserUsage" ADD CONSTRAINT "UserUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
