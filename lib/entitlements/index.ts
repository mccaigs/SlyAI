/**
 * Entitlements & Capability System
 * 
 * This is the SINGLE source of truth for checking user access to features.
 * Every tool and feature MUST call canUse() before executing.
 * 
 * The system handles:
 * - Plan-based static entitlements (what features a plan includes)
 * - Usage-based dynamic limits (how much of each feature has been used)
 * - Billing cycle resets
 * - Graceful error messaging for upgrade prompts
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";

/**
 * All capabilities that can be checked via canUse()
 */
export type Capability =
  | "file_upload"
  | "academic_assistant"
  | "plagiarism_check"
  | "study_plan"
  | "agent_invocation"
  | "study_groups"
  | "group_ai_interaction"
  | "workspaces"
  | "style_analyser"
  | "deep_search"
  | "custom_agent_create"
  | "chat_response";

/**
 * Result of a capability check
 */
export interface CanUseResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  used: number;
  reason: CanUseReason;
  upgradeRequired: boolean;
  featureDisabled: boolean;
}

export type CanUseReason =
  | "allowed"
  | "limit_reached"
  | "feature_disabled"
  | "no_subscription"
  | "subscription_inactive"
  | "plan_not_found";

/**
 * Internal type for plan limits lookup
 */
interface PlanLimitsData {
  fileUploadsPerMonth: number;
  maxFiles: number;
  maxFileSize: number;
  maxTotalStorage: number;
  academicRunsPerMonth: number;
  plagiarismChecksPerMonth: number;
  studyPlansPerMonth: number;
  agentInvocationsPerMonth: number;
  maxCustomAgents: number;
  studyGroupsEnabled: boolean;
  maxStudyGroups: number;
  groupAiInteractionsPerMonth: number;
  workspacesEnabled: boolean;
  maxWorkspaces: number;
  styleAnalyserEnabled: boolean;
  styleAnalysisPerMonth: number;
  deepSearchEnabled: boolean;
  chatResponsesPerMonth: number;
}

/**
 * Default limits for free/no plan users
 */
const FREE_PLAN_LIMITS: PlanLimitsData = {
  fileUploadsPerMonth: 0,
  maxFiles: 0,
  maxFileSize: 0,
  maxTotalStorage: 0,
  academicRunsPerMonth: 0,
  plagiarismChecksPerMonth: 0,
  studyPlansPerMonth: 0,
  agentInvocationsPerMonth: 0,
  maxCustomAgents: 0,
  studyGroupsEnabled: false,
  maxStudyGroups: 0,
  groupAiInteractionsPerMonth: 0,
  workspacesEnabled: false,
  maxWorkspaces: 0,
  styleAnalyserEnabled: false,
  styleAnalysisPerMonth: 0,
  deepSearchEnabled: false,
  chatResponsesPerMonth: 0,
};

/**
 * Get or create user usage record for the current billing period
 */
async function getOrCreateUserUsage(userId: string) {
  // First try to get existing usage
  let usage = await prisma.userUsage.findUnique({
    where: { userId },
  });

  // Get subscription to determine billing period
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      currentPeriodStart: true,
      currentPeriodEnd: true,
      status: true,
    },
  });

  const now = new Date();
  
  // Determine period boundaries
  let periodStart: Date;
  let periodEnd: Date;

  if (subscription?.currentPeriodStart && subscription?.currentPeriodEnd) {
    periodStart = subscription.currentPeriodStart;
    periodEnd = subscription.currentPeriodEnd;
  } else {
    // Default to calendar month for users without subscription
    periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }

  // Check if we need to reset usage (new billing period)
  if (usage) {
    const usagePeriodEnd = new Date(usage.periodEnd);
    if (now >= usagePeriodEnd) {
      // Reset usage for new period
      usage = await prisma.userUsage.update({
        where: { userId },
        data: {
          periodStart,
          periodEnd,
          fileUploadsUsed: 0,
          academicRunsUsed: 0,
          plagiarismChecksUsed: 0,
          studyPlansUsed: 0,
          agentInvocationsUsed: 0,
          groupAiInteractionsUsed: 0,
          styleAnalysisUsed: 0,
          searchCreditsUsed: 0,
          lastResetAt: now,
        },
      });
    }
  } else {
    // Create new usage record
    usage = await prisma.userUsage.create({
      data: {
        id: generateId(),
        userId,
        periodStart,
        periodEnd,
      },
    });
  }

  return usage;
}

/**
 * Get plan limits for a user
 */
async function getPlanLimits(userId: string): Promise<{
  limits: PlanLimitsData;
  hasActiveSubscription: boolean;
  planSlug: string | null;
}> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      plan: true,
      status: true,
    },
  });

  if (!subscription || subscription.status !== "active") {
    return {
      limits: FREE_PLAN_LIMITS,
      hasActiveSubscription: false,
      planSlug: null,
    };
  }

  const plan = await prisma.plan.findFirst({
    where: {
      slug: subscription.plan,
      isActive: true,
    },
    include: {
      planLimits: true,
    },
  });

  if (!plan?.planLimits) {
    return {
      limits: FREE_PLAN_LIMITS,
      hasActiveSubscription: true,
      planSlug: subscription.plan,
    };
  }

  const pl = plan.planLimits;
  return {
    limits: {
      fileUploadsPerMonth: pl.fileUploadsPerMonth,
      maxFiles: pl.maxFiles,
      maxFileSize: pl.maxFileSize,
      maxTotalStorage: pl.maxTotalStorage,
      academicRunsPerMonth: pl.academicRunsPerMonth,
      plagiarismChecksPerMonth: pl.plagiarismChecksPerMonth,
      studyPlansPerMonth: pl.studyPlansPerMonth,
      agentInvocationsPerMonth: pl.agentInvocationsPerMonth,
      maxCustomAgents: pl.maxCustomAgents,
      studyGroupsEnabled: pl.studyGroupsEnabled,
      maxStudyGroups: pl.maxStudyGroups,
      groupAiInteractionsPerMonth: pl.groupAiInteractionsPerMonth,
      workspacesEnabled: pl.workspacesEnabled,
      maxWorkspaces: pl.maxWorkspaces,
      styleAnalyserEnabled: pl.styleAnalyserEnabled,
      styleAnalysisPerMonth: pl.styleAnalysisPerMonth,
      deepSearchEnabled: pl.deepSearchEnabled,
      chatResponsesPerMonth: pl.chatResponsesPerMonth,
    },
    hasActiveSubscription: true,
    planSlug: subscription.plan,
  };
}

/**
 * Main capability check function.
 * 
 * This is the SINGLE entry point for all entitlement checks.
 * Every feature must call this before executing.
 * 
 * @param userId - The user to check
 * @param capability - The capability to check
 * @returns CanUseResult with allowed status, remaining usage, and reason
 */
export async function canUse(
  userId: string,
  capability: Capability
): Promise<CanUseResult> {
  // Get plan limits and subscription status
  const { limits, hasActiveSubscription, planSlug } = await getPlanLimits(userId);

  // No subscription = no access to paid features
  if (!hasActiveSubscription) {
    return {
      allowed: false,
      remaining: 0,
      limit: 0,
      used: 0,
      reason: "no_subscription",
      upgradeRequired: true,
      featureDisabled: true,
    };
  }

  // Get current usage
  const usage = await getOrCreateUserUsage(userId);

  // Check each capability
  switch (capability) {
    case "file_upload": {
      const limit = limits.fileUploadsPerMonth;
      const used = usage.fileUploadsUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "academic_assistant": {
      const limit = limits.academicRunsPerMonth;
      const used = usage.academicRunsUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "plagiarism_check": {
      const limit = limits.plagiarismChecksPerMonth;
      const used = usage.plagiarismChecksUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "study_plan": {
      const limit = limits.studyPlansPerMonth;
      const used = usage.studyPlansUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "agent_invocation": {
      const limit = limits.agentInvocationsPerMonth;
      const used = usage.agentInvocationsUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "custom_agent_create": {
      // Check how many custom agents user has created
      const agentCount = await prisma.agent.count({
        where: {
          userId,
          isPrebuilt: false,
        },
      });
      
      const limit = limits.maxCustomAgents;
      const remaining = Math.max(0, limit - agentCount);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: agentCount,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used: agentCount,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "study_groups": {
      if (!limits.studyGroupsEnabled || limits.maxStudyGroups === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      // Check how many groups user owns
      const groupCount = await prisma.group.count({
        where: { ownerId: userId },
      });
      
      const remaining = Math.max(0, limits.maxStudyGroups - groupCount);
      
      return {
        allowed: remaining > 0,
        remaining,
        limit: limits.maxStudyGroups,
        used: groupCount,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "group_ai_interaction": {
      const limit = limits.groupAiInteractionsPerMonth;
      const used = usage.groupAiInteractionsUsed;
      const remaining = Math.max(0, limit - used);
      
      if (!limits.studyGroupsEnabled || limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "workspaces": {
      if (!limits.workspacesEnabled || limits.maxWorkspaces === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      // For now, workspaces are just enabled/disabled
      // TODO: Count actual workspaces when Workspace model is added
      return {
        allowed: true,
        remaining: limits.maxWorkspaces,
        limit: limits.maxWorkspaces,
        used: 0,
        reason: "allowed",
        upgradeRequired: false,
        featureDisabled: false,
      };
    }

    case "style_analyser": {
      if (!limits.styleAnalyserEnabled) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      const limit = limits.styleAnalysisPerMonth;
      const used = usage.styleAnalysisUsed;
      const remaining = Math.max(0, limit - used);
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "deep_search": {
      if (!limits.deepSearchEnabled) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      // Deep search uses existing searchCreditsUsed
      // Get limit from subscription
      const subscription = await prisma.subscription.findUnique({
        where: { userId },
        select: { searchCreditsLimit: true },
      });
      
      const limit = subscription?.searchCreditsLimit ?? 0;
      const used = usage.searchCreditsUsed;
      const remaining = Math.max(0, limit - used);
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    case "chat_response": {
      const limit = limits.chatResponsesPerMonth;
      const used = usage.chatResponsesUsed;
      const remaining = Math.max(0, limit - used);
      
      if (limit === 0) {
        return {
          allowed: false,
          remaining: 0,
          limit: 0,
          used: 0,
          reason: "feature_disabled",
          upgradeRequired: true,
          featureDisabled: true,
        };
      }
      
      return {
        allowed: remaining > 0,
        remaining,
        limit,
        used,
        reason: remaining > 0 ? "allowed" : "limit_reached",
        upgradeRequired: remaining === 0,
        featureDisabled: false,
      };
    }

    default:
      return {
        allowed: false,
        remaining: 0,
        limit: 0,
        used: 0,
        reason: "feature_disabled",
        upgradeRequired: true,
        featureDisabled: true,
      };
  }
}

/**
 * Increment usage for a capability after successful execution.
 * Call this AFTER the feature has been used successfully.
 */
export async function incrementUsage(
  userId: string,
  capability: Capability,
  amount: number = 1
): Promise<void> {
  // Ensure usage record exists
  await getOrCreateUserUsage(userId);

  const updateData: Record<string, { increment: number }> = {};

  switch (capability) {
    case "file_upload":
      updateData.fileUploadsUsed = { increment: amount };
      break;
    case "academic_assistant":
      updateData.academicRunsUsed = { increment: amount };
      break;
    case "plagiarism_check":
      updateData.plagiarismChecksUsed = { increment: amount };
      break;
    case "study_plan":
      updateData.studyPlansUsed = { increment: amount };
      break;
    case "agent_invocation":
      updateData.agentInvocationsUsed = { increment: amount };
      break;
    case "group_ai_interaction":
      updateData.groupAiInteractionsUsed = { increment: amount };
      break;
    case "style_analyser":
      updateData.styleAnalysisUsed = { increment: amount };
      break;
    case "deep_search":
      updateData.searchCreditsUsed = { increment: amount };
      break;
    case "chat_response":
      updateData.chatResponsesUsed = { increment: amount };
      break;
    // Some capabilities don't have usage tracking (they're count-based like custom_agent_create)
    default:
      return;
  }

  await prisma.userUsage.update({
    where: { userId },
    data: updateData,
  });
}

/**
 * Get all usage stats for a user (for dashboard display)
 */
export async function getUserUsageStats(userId: string) {
  const { limits, hasActiveSubscription, planSlug } = await getPlanLimits(userId);
  const usage = await getOrCreateUserUsage(userId);

  return {
    hasActiveSubscription,
    planSlug,
    periodStart: usage.periodStart,
    periodEnd: usage.periodEnd,
    capabilities: {
      fileUpload: {
        used: usage.fileUploadsUsed,
        limit: limits.fileUploadsPerMonth,
        remaining: Math.max(0, limits.fileUploadsPerMonth - usage.fileUploadsUsed),
      },
      academicAssistant: {
        used: usage.academicRunsUsed,
        limit: limits.academicRunsPerMonth,
        remaining: Math.max(0, limits.academicRunsPerMonth - usage.academicRunsUsed),
      },
      plagiarismCheck: {
        used: usage.plagiarismChecksUsed,
        limit: limits.plagiarismChecksPerMonth,
        remaining: Math.max(0, limits.plagiarismChecksPerMonth - usage.plagiarismChecksUsed),
      },
      studyPlan: {
        used: usage.studyPlansUsed,
        limit: limits.studyPlansPerMonth,
        remaining: Math.max(0, limits.studyPlansPerMonth - usage.studyPlansUsed),
      },
      agentInvocation: {
        used: usage.agentInvocationsUsed,
        limit: limits.agentInvocationsPerMonth,
        remaining: Math.max(0, limits.agentInvocationsPerMonth - usage.agentInvocationsUsed),
      },
      groupAiInteraction: {
        used: usage.groupAiInteractionsUsed,
        limit: limits.groupAiInteractionsPerMonth,
        remaining: Math.max(0, limits.groupAiInteractionsPerMonth - usage.groupAiInteractionsUsed),
      },
      styleAnalysis: {
        used: usage.styleAnalysisUsed,
        limit: limits.styleAnalysisPerMonth,
        remaining: Math.max(0, limits.styleAnalysisPerMonth - usage.styleAnalysisUsed),
      },
      deepSearch: {
        used: usage.searchCreditsUsed,
        limit: 0, // Will be populated from subscription
        remaining: 0,
      },
    },
    features: {
      studyGroupsEnabled: limits.studyGroupsEnabled,
      workspacesEnabled: limits.workspacesEnabled,
      styleAnalyserEnabled: limits.styleAnalyserEnabled,
      deepSearchEnabled: limits.deepSearchEnabled,
    },
    limits: {
      maxFiles: limits.maxFiles,
      maxFileSize: limits.maxFileSize,
      maxTotalStorage: limits.maxTotalStorage,
      maxStudyGroups: limits.maxStudyGroups,
      maxWorkspaces: limits.maxWorkspaces,
      maxCustomAgents: limits.maxCustomAgents,
    },
  };
}

/**
 * Helper to format entitlement error for UI display
 */
export function formatEntitlementError(result: CanUseResult, featureName: string): string {
  switch (result.reason) {
    case "no_subscription":
      return `${featureName} requires an active subscription. Please upgrade to access this feature.`;
    case "subscription_inactive":
      return `Your subscription is inactive. Please renew to continue using ${featureName}.`;
    case "feature_disabled":
      return `${featureName} is not available on your current plan. Upgrade to unlock this feature.`;
    case "limit_reached":
      return `You've reached your monthly limit for ${featureName} (${result.used}/${result.limit}). Upgrade for more.`;
    case "plan_not_found":
      return `Unable to verify your plan. Please contact support.`;
    default:
      return `Unable to access ${featureName}. Please try again or contact support.`;
  }
}
