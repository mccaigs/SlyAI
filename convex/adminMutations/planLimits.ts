import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Update token limits for an AI model within a plan
 * 
 * Guardrails:
 * - Requires ADMIN or SUPERADMIN role
 * - Values must be null or >= 0 (no negatives)
 * - Warns (but doesn't block) if new limits < current usage
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.2 - Controlled limit updates
 */
export const updatePlanModelTokenLimits = mutation({
  args: {
    planId: v.string(),
    aiModelId: v.string(),
    maxTokens: v.optional(v.union(v.number(), v.null())),
    dailyTokenLimit: v.optional(v.union(v.number(), v.null())),
    monthlyTokenLimit: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "model.setTokenLimits",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Unauthorized attempt to update token limits for ${args.aiModelId} on plan ${args.planId}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Validate inputs (no negatives allowed)
    if (args.maxTokens !== undefined && args.maxTokens !== null && args.maxTokens < 0) {
      const errorMessage = "maxTokens cannot be negative";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setTokenLimits",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update token limits for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId, maxTokens: args.maxTokens },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    if (args.dailyTokenLimit !== undefined && args.dailyTokenLimit !== null && args.dailyTokenLimit < 0) {
      const errorMessage = "dailyTokenLimit cannot be negative";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setTokenLimits",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update token limits for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId, dailyTokenLimit: args.dailyTokenLimit },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    if (args.monthlyTokenLimit !== undefined && args.monthlyTokenLimit !== null && args.monthlyTokenLimit < 0) {
      const errorMessage = "monthlyTokenLimit cannot be negative";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setTokenLimits",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update token limits for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId, monthlyTokenLimit: args.monthlyTokenLimit },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Find the planModel record
    const planModel = await ctx.db
      .query("planModels")
      .withIndex("by_planId", (q) => q.eq("planId", args.planId))
      .filter((q) => q.eq(q.field("aiModelId"), args.aiModelId))
      .first();

    if (!planModel) {
      const errorMessage = `Model ${args.aiModelId} not found for plan ${args.planId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setTokenLimits",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update token limits for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check for no-op (idempotency)
    const hasMaxTokensChange = args.maxTokens !== undefined && planModel.maxTokens !== args.maxTokens;
    const hasDailyChange = args.dailyTokenLimit !== undefined && planModel.dailyTokenLimit !== args.dailyTokenLimit;
    const hasMonthlyChange = args.monthlyTokenLimit !== undefined && planModel.monthlyTokenLimit !== args.monthlyTokenLimit;

    if (!hasMaxTokensChange && !hasDailyChange && !hasMonthlyChange) {
      return {
        success: true,
        message: "No changes needed - limits already match requested values",
        noChange: true,
        warnings: [],
      };
    }

    // Step 5: Build update object and warnings
    const updates: any = { updatedAt: Date.now() };
    const warnings: string[] = [];
    const before: any = {};
    const after: any = {};

    if (hasMaxTokensChange) {
      updates.maxTokens = args.maxTokens;
      before.maxTokens = planModel.maxTokens;
      after.maxTokens = args.maxTokens;
    }

    if (hasDailyChange) {
      updates.dailyTokenLimit = args.dailyTokenLimit;
      before.dailyTokenLimit = planModel.dailyTokenLimit;
      after.dailyTokenLimit = args.dailyTokenLimit;
      
      // Warning: Check if new limit is lower than typical usage (informational only)
      if (args.dailyTokenLimit !== null && args.dailyTokenLimit !== undefined && planModel.dailyTokenLimit !== null && planModel.dailyTokenLimit !== undefined && 
          args.dailyTokenLimit < planModel.dailyTokenLimit) {
        warnings.push(`Daily limit reduced from ${planModel.dailyTokenLimit} to ${args.dailyTokenLimit}`);
      }
    }

    if (hasMonthlyChange) {
      updates.monthlyTokenLimit = args.monthlyTokenLimit;
      before.monthlyTokenLimit = planModel.monthlyTokenLimit;
      after.monthlyTokenLimit = args.monthlyTokenLimit;
      
      // Warning: Check if new limit is lower than typical usage (informational only)
      if (args.monthlyTokenLimit !== null && args.monthlyTokenLimit !== undefined && planModel.monthlyTokenLimit !== null && planModel.monthlyTokenLimit !== undefined && 
          args.monthlyTokenLimit < planModel.monthlyTokenLimit) {
        warnings.push(`Monthly limit reduced from ${planModel.monthlyTokenLimit} to ${args.monthlyTokenLimit}`);
      }
    }

    // Step 6: Perform the mutation
    await ctx.db.patch(planModel._id, updates);

    // Step 7: Get plan name for summary
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planId))
      .first();

    const planName = plan?.name || args.planId;

    // Step 8: Write success audit log
    const summary = `Updated token limits for ${args.aiModelId} on plan ${planName} (${args.planId})`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "model.setTokenLimits",
      targetType: "PlanModel",
      targetId: `${args.planId}:${args.aiModelId}`,
      summary,
      metadata: {
        planId: args.planId,
        planName,
        aiModelId: args.aiModelId,
        before,
        after,
        warnings: warnings.length > 0 ? warnings : undefined,
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
      warnings,
    };
  },
});

/**
 * Update monthly budget cap for an AI model within a plan
 * 
 * Guardrails:
 * - Requires ADMIN or SUPERADMIN role
 * - Value must be null or >= 0 (no negatives)
 * - Warns (but doesn't block) if new cap < current month spend
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.2 - Controlled budget cap updates
 */
export const updatePlanModelBudgetCap = mutation({
  args: {
    planId: v.string(),
    aiModelId: v.string(),
    monthlyCapUsd: v.union(v.number(), v.null()),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "model.setBudgetCap",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Unauthorized attempt to update budget cap for ${args.aiModelId} on plan ${args.planId}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Validate input (no negatives allowed)
    if (args.monthlyCapUsd !== null && args.monthlyCapUsd < 0) {
      const errorMessage = "monthlyCapUsd cannot be negative";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setBudgetCap",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update budget cap for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId, monthlyCapUsd: args.monthlyCapUsd },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Find the planModel record
    const planModel = await ctx.db
      .query("planModels")
      .withIndex("by_planId", (q) => q.eq("planId", args.planId))
      .filter((q) => q.eq(q.field("aiModelId"), args.aiModelId))
      .first();

    if (!planModel) {
      const errorMessage = `Model ${args.aiModelId} not found for plan ${args.planId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "model.setBudgetCap",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to update budget cap for ${args.aiModelId} on plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check for no-op (idempotency)
    if (planModel.monthlyCapUsd === args.monthlyCapUsd) {
      return {
        success: true,
        message: "No changes needed - budget cap already matches requested value",
        noChange: true,
        warnings: [],
      };
    }

    // Step 5: Check for warnings (current spend vs new cap)
    const warnings: string[] = [];
    const currentSpend = planModel.currentMonthUsd || 0;

    if (args.monthlyCapUsd !== null && currentSpend > args.monthlyCapUsd) {
      const currentSpendDollars = (currentSpend / 100).toFixed(2);
      const newCapDollars = (args.monthlyCapUsd / 100).toFixed(2);
      warnings.push(
        `Warning: Current month spend ($${currentSpendDollars}) exceeds new cap ($${newCapDollars})`
      );
    }

    // Step 6: Perform the mutation
    const previousCap = planModel.monthlyCapUsd;
    await ctx.db.patch(planModel._id, {
      monthlyCapUsd: args.monthlyCapUsd ?? undefined,
      updatedAt: Date.now(),
    });

    // Step 7: Get plan name for summary
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planId))
      .first();

    const planName = plan?.name || args.planId;

    // Step 8: Format summary
    const previousCapStr = previousCap !== null && previousCap !== undefined
      ? `$${(previousCap / 100).toFixed(2)}`
      : "unlimited";
    const newCapStr = args.monthlyCapUsd !== null
      ? `$${(args.monthlyCapUsd / 100).toFixed(2)}`
      : "unlimited";

    const summary = `Updated budget cap for ${args.aiModelId} on plan ${planName} (${args.planId}): ${previousCapStr} → ${newCapStr}`;

    // Step 9: Write success audit log
    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "model.setBudgetCap",
      targetType: "PlanModel",
      targetId: `${args.planId}:${args.aiModelId}`,
      summary,
      metadata: {
        planId: args.planId,
        planName,
        aiModelId: args.aiModelId,
        previousCapUsd: previousCap,
        newCapUsd: args.monthlyCapUsd,
        currentMonthUsd: currentSpend,
        warnings: warnings.length > 0 ? warnings : undefined,
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
      warnings,
    };
  },
});
