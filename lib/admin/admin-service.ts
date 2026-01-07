/**
 * Admin Controls Service
 * 
 * Minimal but functional admin operations:
 * - Enable/disable features
 * - Adjust plan limits
 * - View usage & cost summaries
 * - Monitor platform health
 * 
 * Functionality first, no cosmetic dashboards.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { enableGlobalFeature, disableGlobalFeature, enablePlanFeature, disablePlanFeature } from "@/lib/feature-flags";
import { getGlobalSpendStatus } from "@/lib/cost-guardrails";
import { getEmergencyStatus } from "@/lib/emergency";
import { getIncidentStats, getRecentIncidents } from "@/lib/incident";
import { getAllCircuitStates } from "@/lib/circuit-breaker";

/**
 * Verify user is admin
 */
async function verifyAdmin(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
    throw new Error("Unauthorized: Admin access required");
  }
}

/**
 * Log admin action
 */
async function logAdminAction(params: {
  adminId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  await prisma.adminAuditLog.create({
    data: {
      id: generateId(),
      adminId: params.adminId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      summary: params.summary,
      metadata: params.metadata as any,
      ipAddress: params.ipAddress,
    },
  });
}

/**
 * Enable a global feature flag
 */
export async function adminEnableFeature(params: {
  adminId: string;
  featureSlug: string;
  environment?: "development" | "staging" | "production";
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await enableGlobalFeature(
    params.featureSlug,
    params.environment || "production"
  );

  await logAdminAction({
    adminId: params.adminId,
    action: "enable_feature",
    targetType: "feature_flag",
    targetId: params.featureSlug,
    summary: `Enabled feature: ${params.featureSlug}`,
    metadata: { environment: params.environment },
    ipAddress: params.ipAddress,
  });
}

/**
 * Disable a global feature flag
 */
export async function adminDisableFeature(params: {
  adminId: string;
  featureSlug: string;
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await disableGlobalFeature(params.featureSlug);

  await logAdminAction({
    adminId: params.adminId,
    action: "disable_feature",
    targetType: "feature_flag",
    targetId: params.featureSlug,
    summary: `Disabled feature: ${params.featureSlug}`,
    ipAddress: params.ipAddress,
  });
}

/**
 * Enable feature for specific plan
 */
export async function adminEnablePlanFeature(params: {
  adminId: string;
  planId: string;
  featureSlug: string;
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await enablePlanFeature(params.planId, params.featureSlug);

  await logAdminAction({
    adminId: params.adminId,
    action: "enable_plan_feature",
    targetType: "plan_feature",
    targetId: `${params.planId}:${params.featureSlug}`,
    summary: `Enabled feature ${params.featureSlug} for plan ${params.planId}`,
    metadata: { planId: params.planId, featureSlug: params.featureSlug },
    ipAddress: params.ipAddress,
  });
}

/**
 * Disable feature for specific plan
 */
export async function adminDisablePlanFeature(params: {
  adminId: string;
  planId: string;
  featureSlug: string;
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await disablePlanFeature(params.planId, params.featureSlug);

  await logAdminAction({
    adminId: params.adminId,
    action: "disable_plan_feature",
    targetType: "plan_feature",
    targetId: `${params.planId}:${params.featureSlug}`,
    summary: `Disabled feature ${params.featureSlug} for plan ${params.planId}`,
    metadata: { planId: params.planId, featureSlug: params.featureSlug },
    ipAddress: params.ipAddress,
  });
}

/**
 * Update plan limits
 */
export async function adminUpdatePlanLimits(params: {
  adminId: string;
  planId: string;
  limits: {
    maxDocuments?: number;
    maxDocumentSize?: number;
    maxVersionsPerDoc?: number;
    maxFiles?: number;
    maxFileSize?: number;
    maxTotalStorage?: number;
    allowedFileTypes?: string[];
    maxAudioDuration?: number;
    maxAudioFiles?: number;
    transcriptionEnabled?: boolean;
    maxCitations?: number;
    maxGroups?: number;
    maxGroupMembers?: number;
    maxCollaborators?: number;
  };
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  const existingLimits = await prisma.planLimits.findUnique({
    where: { planId: params.planId },
  });

  if (existingLimits) {
    await prisma.planLimits.update({
      where: { planId: params.planId },
      data: params.limits,
    });
  } else {
    await prisma.planLimits.create({
      data: {
        id: generateId(),
        planId: params.planId,
        ...params.limits,
      },
    });
  }

  await logAdminAction({
    adminId: params.adminId,
    action: "update_plan_limits",
    targetType: "plan",
    targetId: params.planId,
    summary: `Updated limits for plan ${params.planId}`,
    metadata: { limits: params.limits },
    ipAddress: params.ipAddress,
  });
}

/**
 * Get platform usage summary
 */
export async function getUsageSummary(adminId: string) {
  await verifyAdmin(adminId);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // User stats
  const totalUsers = await prisma.user.count();
  const activeUsers = await prisma.user.count({
    where: {
      ChatSession: {
        some: {
          createdAt: { gte: thisMonth },
        },
      },
    },
  });

  // Usage stats
  const todayUsage = await prisma.usageLog.aggregate({
    where: { createdAt: { gte: today } },
    _sum: {
      inputTokens: true,
      outputTokens: true,
      costUsd: true,
    },
    _count: true,
  });

  const monthUsage = await prisma.usageLog.aggregate({
    where: { createdAt: { gte: thisMonth } },
    _sum: {
      inputTokens: true,
      outputTokens: true,
      costUsd: true,
    },
    _count: true,
  });

  // Document stats
  const totalDocuments = await prisma.document.count();
  const documentsToday = await prisma.document.count({
    where: { createdAt: { gte: today } },
  });

  // File stats
  const totalFiles = await prisma.userFile.count();
  const totalStorage = await prisma.userFile.aggregate({
    _sum: { fileSize: true },
  });

  // Audio stats
  const totalAudio = await prisma.audioRecording.count();
  const transcribedAudio = await prisma.audioRecording.count({
    where: { transcriptionStatus: "completed" },
  });

  // Citation stats
  const totalCitations = await prisma.citation.count();

  // Group stats
  const totalGroups = await prisma.group.count();

  return {
    users: {
      total: totalUsers,
      activeThisMonth: activeUsers,
    },
    usage: {
      today: {
        requests: todayUsage._count,
        inputTokens: Number(todayUsage._sum.inputTokens || 0),
        outputTokens: Number(todayUsage._sum.outputTokens || 0),
        costUsd: Number(todayUsage._sum.costUsd || 0),
      },
      month: {
        requests: monthUsage._count,
        inputTokens: Number(monthUsage._sum.inputTokens || 0),
        outputTokens: Number(monthUsage._sum.outputTokens || 0),
        costUsd: Number(monthUsage._sum.costUsd || 0),
      },
    },
    documents: {
      total: totalDocuments,
      createdToday: documentsToday,
    },
    files: {
      total: totalFiles,
      totalStorageBytes: Number(totalStorage._sum.fileSize || 0),
    },
    audio: {
      total: totalAudio,
      transcribed: transcribedAudio,
    },
    citations: {
      total: totalCitations,
    },
    groups: {
      total: totalGroups,
    },
  };
}

/**
 * Get cost summary
 */
export async function getCostSummary(adminId: string) {
  await verifyAdmin(adminId);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Global spend status
  const globalSpend = await getGlobalSpendStatus();

  // Cost by plan
  const costByPlan = await prisma.usageLog.groupBy({
    by: ["planId"],
    where: {
      createdAt: { gte: thisMonth },
      planId: { not: null },
    },
    _sum: { costUsd: true },
    _count: true,
  });

  // Top spending users
  const topUsers = await prisma.usageLog.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: thisMonth } },
    _sum: { costUsd: true },
    orderBy: { _sum: { costUsd: "desc" } },
    take: 10,
  });

  return {
    global: {
      dailySpent: globalSpend.dailySpent,
      dailyCeiling: globalSpend.dailyCeiling,
      percentUsed: globalSpend.percentUsed,
      isNearLimit: globalSpend.isNearLimit,
    },
    byPlan: costByPlan.map(p => ({
      planId: p.planId,
      requests: p._count,
      costUsd: Number(p._sum.costUsd || 0),
    })),
    topUsers: topUsers.map(u => ({
      userId: u.userId,
      costUsd: Number(u._sum.costUsd || 0),
    })),
  };
}

/**
 * Get platform health status
 */
export async function getPlatformHealth(adminId: string) {
  await verifyAdmin(adminId);

  // Emergency status
  const emergencyStatus = await getEmergencyStatus();

  // Circuit breaker states
  const circuitStates = await getAllCircuitStates();

  // Recent incidents
  const incidents = await getIncidentStats(24);

  // Provider health
  const providerHealth = await prisma.providerHealthLog.findMany({
    where: {
      createdAt: {
        gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return {
    emergency: emergencyStatus,
    circuitBreakers: circuitStates,
    incidents: {
      total: incidents.total,
      critical: incidents.critical,
      byCategory: incidents.byCategory,
      bySeverity: incidents.bySeverity,
    },
    providerHealth: providerHealth.map(p => ({
      providerId: p.providerId,
      successRate: p.successCount / (p.requestCount || 1),
      avgLatencyMs: p.avgLatencyMs,
      totalCost: Number(p.totalCostUsd),
      windowStart: p.windowStart,
      windowEnd: p.windowEnd,
    })),
  };
}

/**
 * Get recent admin actions
 */
export async function getAdminAuditLog(adminId: string, limit: number = 50) {
  await verifyAdmin(adminId);

  return prisma.adminAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      User: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });
}

/**
 * List all plans with limits
 */
export async function listPlansWithLimits(adminId: string) {
  await verifyAdmin(adminId);

  return prisma.plan.findMany({
    include: {
      planLimits: true,
      planModels: {
        include: {
          aiModel: {
            select: {
              id: true,
              name: true,
              modelId: true,
            },
          },
        },
      },
      planFeatures: true,
    },
    orderBy: { displayOrder: "asc" },
  });
}

/**
 * Get user details for admin
 */
export async function getUserDetails(adminId: string, userId: string) {
  await verifyAdmin(adminId);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      Subscription: true,
      _count: {
        select: {
          documents: true,
          files: true,
          citations: true,
          audioRecordings: true,
          ownedGroups: true,
          groupMemberships: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Get usage stats
  const usageStats = await prisma.usageLog.aggregate({
    where: { userId },
    _sum: {
      inputTokens: true,
      outputTokens: true,
      costUsd: true,
    },
    _count: true,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      onboardingCompleted: user.onboardingCompleted,
    },
    subscription: user.Subscription,
    counts: user._count,
    usage: {
      totalRequests: usageStats._count,
      totalInputTokens: Number(usageStats._sum.inputTokens || 0),
      totalOutputTokens: Number(usageStats._sum.outputTokens || 0),
      totalCostUsd: Number(usageStats._sum.costUsd || 0),
    },
  };
}

/**
 * Emergency: Freeze platform
 */
export async function emergencyFreezePlatform(params: {
  adminId: string;
  reason: string;
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await disableGlobalFeature("platform_enabled");

  await logAdminAction({
    adminId: params.adminId,
    action: "emergency_freeze",
    targetType: "platform",
    summary: `EMERGENCY: Platform frozen - ${params.reason}`,
    metadata: { reason: params.reason },
    ipAddress: params.ipAddress,
  });
}

/**
 * Emergency: Unfreeze platform
 */
export async function emergencyUnfreezePlatform(params: {
  adminId: string;
  ipAddress?: string;
}) {
  await verifyAdmin(params.adminId);

  await enableGlobalFeature("platform_enabled", "production");

  await logAdminAction({
    adminId: params.adminId,
    action: "emergency_unfreeze",
    targetType: "platform",
    summary: "Platform unfrozen",
    ipAddress: params.ipAddress,
  });
}
