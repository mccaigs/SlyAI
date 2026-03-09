import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Toggle plan visibility (public/hidden)
 * 
 * Guardrails:
 * - Requires ADMIN or SUPERADMIN role
 * - Must not hide all plans (at least one must remain public)
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.3 - Plan configuration toggles
 */
export const togglePlanVisibility = mutation({
  args: {
    planSlug: v.string(),
    isPublic: v.boolean(),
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
        action: "plan.setVisibility",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Unauthorized attempt to set visibility for plan ${args.planSlug}`,
        metadata: { planSlug: args.planSlug, isPublic: args.isPublic },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Find the plan
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planSlug))
      .first();

    if (!plan) {
      const errorMessage = `Plan not found: ${args.planSlug}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "plan.setVisibility",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Failed to set visibility for plan ${args.planSlug}: ${errorMessage}`,
        metadata: { planSlug: args.planSlug, isPublic: args.isPublic },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Check for no-op (idempotency)
    if (plan.isPublic === args.isPublic) {
      return {
        success: true,
        message: `Plan ${plan.name} is already ${args.isPublic ? "public" : "hidden"}`,
        noChange: true,
      };
    }

    // Step 4: GUARDRAIL - Prevent hiding all plans
    if (!args.isPublic) {
      const publicPlans = await ctx.db
        .query("plans")
        .withIndex("by_isActive", (q) => q.eq("isActive", true))
        .filter((q) => q.eq(q.field("isPublic"), true))
        .collect();

      if (publicPlans.length <= 1) {
        const errorMessage = `Cannot hide the last public plan. At least one plan must remain public.`;
        await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
          adminUserId: admin.userId,
          adminEmail: admin.email,
          action: "plan.setVisibility",
          targetType: "Plan",
          targetId: args.planSlug,
          summary: `Failed to hide plan ${plan.name} (${args.planSlug}): ${errorMessage}`,
          metadata: {
            planSlug: args.planSlug,
            planName: plan.name,
            publicPlansCount: publicPlans.length,
          },
          success: false,
          errorMessage,
        });
        throw new Error(errorMessage);
      }
    }

    // Step 5: Perform the mutation
    const previousValue = plan.isPublic;
    await ctx.db.patch(plan._id, {
      isPublic: args.isPublic,
      updatedAt: Date.now(),
    });

    // Step 6: Write success audit log
    const summary = args.isPublic
      ? `Made plan ${plan.name} (${args.planSlug}) public`
      : `Hid plan ${plan.name} (${args.planSlug})`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "plan.setVisibility",
      targetType: "Plan",
      targetId: args.planSlug,
      summary,
      metadata: {
        planSlug: args.planSlug,
        planName: plan.name,
        previousValue,
        newValue: args.isPublic,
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

/**
 * Toggle plan active status
 * 
 * Guardrails:
 * - Requires SUPERADMIN role only (higher risk)
 * - Must not deactivate all plans
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.3 - Plan configuration toggles
 */
export const togglePlanActive = mutation({
  args: {
    planSlug: v.string(),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check - SUPERADMIN ONLY
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "plan.setActive",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Unauthorized attempt to set active status for plan ${args.planSlug}`,
        metadata: { planSlug: args.planSlug, isActive: args.isActive },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Find the plan
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planSlug))
      .first();

    if (!plan) {
      const errorMessage = `Plan not found: ${args.planSlug}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "plan.setActive",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Failed to set active status for plan ${args.planSlug}: ${errorMessage}`,
        metadata: { planSlug: args.planSlug, isActive: args.isActive },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Check for no-op (idempotency)
    if (plan.isActive === args.isActive) {
      return {
        success: true,
        message: `Plan ${plan.name} is already ${args.isActive ? "active" : "inactive"}`,
        noChange: true,
      };
    }

    // Step 4: GUARDRAIL - Prevent deactivating all plans
    if (!args.isActive) {
      const activePlans = await ctx.db
        .query("plans")
        .withIndex("by_isActive", (q) => q.eq("isActive", true))
        .collect();

      if (activePlans.length <= 1) {
        const errorMessage = `Cannot deactivate the last active plan. At least one plan must remain active.`;
        await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
          adminUserId: admin.userId,
          adminEmail: admin.email,
          action: "plan.setActive",
          targetType: "Plan",
          targetId: args.planSlug,
          summary: `Failed to deactivate plan ${plan.name} (${args.planSlug}): ${errorMessage}`,
          metadata: {
            planSlug: args.planSlug,
            planName: plan.name,
            activePlansCount: activePlans.length,
          },
          success: false,
          errorMessage,
        });
        throw new Error(errorMessage);
      }

      // Note: Subscription check would go here if subscription data available
      // For now, we proceed with the warning that this should be checked manually
    }

    // Step 5: Perform the mutation
    const previousValue = plan.isActive;
    await ctx.db.patch(plan._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    });

    // Step 6: Write success audit log
    const summary = args.isActive
      ? `Activated plan ${plan.name} (${args.planSlug})`
      : `Deactivated plan ${plan.name} (${args.planSlug})`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "plan.setActive",
      targetType: "Plan",
      targetId: args.planSlug,
      summary,
      metadata: {
        planSlug: args.planSlug,
        planName: plan.name,
        previousValue,
        newValue: args.isActive,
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

/**
 * Toggle plan highlighted status
 * 
 * Guardrails:
 * - Requires ADMIN or SUPERADMIN role
 * - No blocking rules (marketing/UI only)
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.3 - Plan configuration toggles
 */
export const togglePlanHighlighted = mutation({
  args: {
    planSlug: v.string(),
    isHighlighted: v.boolean(),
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
        action: "plan.setHighlighted",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Unauthorized attempt to set highlighted status for plan ${args.planSlug}`,
        metadata: { planSlug: args.planSlug, isHighlighted: args.isHighlighted },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: Find the plan
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.planSlug))
      .first();

    if (!plan) {
      const errorMessage = `Plan not found: ${args.planSlug}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "plan.setHighlighted",
        targetType: "Plan",
        targetId: args.planSlug,
        summary: `Failed to set highlighted status for plan ${args.planSlug}: ${errorMessage}`,
        metadata: { planSlug: args.planSlug, isHighlighted: args.isHighlighted },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Check for no-op (idempotency)
    if (plan.isHighlighted === args.isHighlighted) {
      return {
        success: true,
        message: `Plan ${plan.name} is already ${args.isHighlighted ? "highlighted" : "not highlighted"}`,
        noChange: true,
      };
    }

    // Step 4: Perform the mutation (no guardrails needed - UI/marketing only)
    const previousValue = plan.isHighlighted;
    await ctx.db.patch(plan._id, {
      isHighlighted: args.isHighlighted,
      updatedAt: Date.now(),
    });

    // Step 5: Write success audit log
    const summary = args.isHighlighted
      ? `Highlighted plan ${plan.name} (${args.planSlug})`
      : `Removed highlight from plan ${plan.name} (${args.planSlug})`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "plan.setHighlighted",
      targetType: "Plan",
      targetId: args.planSlug,
      summary,
      metadata: {
        planSlug: args.planSlug,
        planName: plan.name,
        previousValue,
        newValue: args.isHighlighted,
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
