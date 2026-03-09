import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Toggle enabled state for an AI model within a plan
 * 
 * Guardrails:
 * - Requires ADMIN or SUPERADMIN role
 * - Validates plan and model exist
 * - Prevents disabling the last enabled model for a plan
 * - Writes audit log for all attempts (success and failure)
 * 
 * Phase 4.1 - First controlled admin mutation
 */
export const togglePlanModelEnabled = mutation({
  args: {
    planId: v.string(),
    aiModelId: v.string(),
    enabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);
    } catch (error) {
      // Log unauthorized attempt
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any, // Will fail but logged for security
        adminEmail: undefined,
        action: args.enabled ? "model.enable" : "model.disable",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Unauthorized attempt to ${args.enabled ? "enable" : "disable"} model ${args.aiModelId} for plan ${args.planId}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Validate plan exists
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planId))
      .first();

    if (!plan) {
      const errorMessage = `Plan not found: ${args.planId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: args.enabled ? "model.enable" : "model.disable",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to ${args.enabled ? "enable" : "disable"} model ${args.aiModelId} for plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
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
        action: args.enabled ? "model.enable" : "model.disable",
        targetType: "PlanModel",
        targetId: `${args.planId}:${args.aiModelId}`,
        summary: `Failed to ${args.enabled ? "enable" : "disable"} model ${args.aiModelId} for plan ${args.planId}: ${errorMessage}`,
        metadata: { planId: args.planId, aiModelId: args.aiModelId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check if this is a no-op (idempotency)
    if (planModel.enabled === args.enabled) {
      // No change needed - don't spam audit log
      return {
        success: true,
        message: `Model ${args.aiModelId} is already ${args.enabled ? "enabled" : "disabled"} for plan ${args.planId}`,
        noChange: true,
      };
    }

    // Step 5: GUARDRAIL - Prevent disabling the last enabled model
    if (!args.enabled) {
      const enabledModels = await ctx.db
        .query("planModels")
        .withIndex("by_planId_enabled", (q) =>
          q.eq("planId", args.planId).eq("enabled", true)
        )
        .collect();

      if (enabledModels.length <= 1) {
        const errorMessage = `Cannot disable the last enabled model for plan ${args.planId}. At least one model must remain enabled.`;
        await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
          adminUserId: admin.userId,
          adminEmail: admin.email,
          action: "model.disable",
          targetType: "PlanModel",
          targetId: `${args.planId}:${args.aiModelId}`,
          summary: `Failed to disable model ${args.aiModelId} for plan ${args.planId}: ${errorMessage}`,
          metadata: {
            planId: args.planId,
            aiModelId: args.aiModelId,
            enabledModelsCount: enabledModels.length,
          },
          success: false,
          errorMessage,
        });
        throw new Error(errorMessage);
      }
    }

    // Step 6: Perform the mutation
    const previousEnabled = planModel.enabled;
    await ctx.db.patch(planModel._id, {
      enabled: args.enabled,
      updatedAt: Date.now(),
    });

    // Step 7: Write success audit log
    const summary = args.enabled
      ? `Enabled model ${args.aiModelId} for plan ${plan.name} (${args.planId})`
      : `Disabled model ${args.aiModelId} for plan ${plan.name} (${args.planId})`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: args.enabled ? "model.enable" : "model.disable",
      targetType: "PlanModel",
      targetId: `${args.planId}:${args.aiModelId}`,
      summary,
      metadata: {
        planId: args.planId,
        planName: plan.name,
        aiModelId: args.aiModelId,
        previousEnabled,
        newEnabled: args.enabled,
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
    };
  },
});
