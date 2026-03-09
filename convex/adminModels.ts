import { query } from "./_generated/server";
import { v } from "convex/values";
import { requireCurrentUser } from "./users";

/**
 * Get AI models as denormalized admin view
 * Composed from planModels + plans + usageLogs
 * Read-only query - no mutations
 */
export const getAdminModels = query({
  args: {
    includeDisabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    // Load all planModels (core configuration)
    const planModels = await ctx.db.query("planModels").collect();

    // Load all plans for metadata
    const plans = await ctx.db.query("plans").collect();
    const planMap = new Map(plans.map((p) => [p.slug, p]));

    // Load usage logs for aggregation
    const usageLogs = await ctx.db.query("usageLogs").collect();

    // Aggregate usage by aiModelId
    const usageByModel = new Map<string, { monthUsd: number; totalTokens: number }>();
    for (const log of usageLogs) {
      const modelId = log.aiModelId || log.modelId;
      if (!modelId) continue;

      const existing = usageByModel.get(modelId) || { monthUsd: 0, totalTokens: 0 };
      
      // Parse costUsd string (e.g., "0.000403") or use costCents
      let costUsd = 0;
      if (log.costUsd) {
        costUsd = parseFloat(log.costUsd) || 0;
      } else if (log.costCents) {
        costUsd = log.costCents / 100;
      }
      
      existing.monthUsd += costUsd;
      existing.totalTokens += log.inputTokens + log.outputTokens;
      usageByModel.set(modelId, existing);
    }

    // Group planModels by aiModelId to build denormalized view
    const modelsById = new Map<string, typeof planModels>();
    for (const pm of planModels) {
      const existing = modelsById.get(pm.aiModelId) || [];
      existing.push(pm);
      modelsById.set(pm.aiModelId, existing);
    }

    // Build denormalized admin view
    const adminModels = [];
    for (const [aiModelId, modelPlanModels] of modelsById) {
      // Skip disabled models if filter is set
      const anyEnabled = modelPlanModels.some((pm) => pm.enabled);
      if (!args.includeDisabled && !anyEnabled) continue;

      // Extract provider from modelId (e.g., "deepseek/deepseek-v3.2" -> "deepseek")
      const provider = aiModelId.includes("/") ? aiModelId.split("/")[0] : "unknown";

      // Build plan associations
      const planAssociations = modelPlanModels.map((pm) => {
        const plan = planMap.get(pm.planId);
        return {
          planSlug: pm.planId,
          planName: plan?.name || pm.planId,
          priority: pm.priority,
          enabled: pm.enabled,
          maxTokens: pm.maxTokens,
          monthlyCapUsd: pm.monthlyCapUsd ? pm.monthlyCapUsd / 100 : undefined, // convert cents to USD
        };
      });

      // Sort by priority
      planAssociations.sort((a, b) => a.priority - b.priority);

      // Get usage data
      const usage = usageByModel.get(aiModelId);

      adminModels.push({
        modelId: aiModelId,
        provider,
        enabled: anyEnabled,
        plans: planAssociations,
        usage: usage
          ? {
              monthUsd: Math.round(usage.monthUsd * 100) / 100,
              totalTokens: usage.totalTokens,
            }
          : { monthUsd: 0, totalTokens: 0 },
      });
    }

    // Sort by modelId for consistent ordering
    adminModels.sort((a, b) => a.modelId.localeCompare(b.modelId));

    return adminModels;
  },
});

/**
 * Get single AI model details by modelId
 */
export const getAdminModel = query({
  args: {
    modelId: v.string(),
  },
  handler: async (ctx, args) => {
    // Get all planModels for this model
    const planModels = await ctx.db
      .query("planModels")
      .withIndex("by_aiModelId", (q) => q.eq("aiModelId", args.modelId))
      .collect();

    if (planModels.length === 0) {
      return null;
    }

    // Load plans for names
    const plans = await ctx.db.query("plans").collect();
    const planMap = new Map(plans.map((p) => [p.slug, p]));

    // Load usage for this model
    const usageLogs = await ctx.db
      .query("usageLogs")
      .withIndex("by_aiModelId", (q) => q.eq("aiModelId", args.modelId))
      .collect();

    // Aggregate usage
    let monthUsd = 0;
    let totalTokens = 0;
    for (const log of usageLogs) {
      if (log.costUsd) {
        monthUsd += parseFloat(log.costUsd) || 0;
      } else if (log.costCents) {
        monthUsd += log.costCents / 100;
      }
      totalTokens += log.inputTokens + log.outputTokens;
    }

    // Extract provider
    const provider = args.modelId.includes("/") ? args.modelId.split("/")[0] : "unknown";

    // Build plan associations
    const planAssociations = planModels.map((pm) => {
      const plan = planMap.get(pm.planId);
      return {
        planSlug: pm.planId,
        planName: plan?.name || pm.planId,
        priority: pm.priority,
        enabled: pm.enabled,
        maxTokens: pm.maxTokens,
        monthlyCapUsd: pm.monthlyCapUsd ? pm.monthlyCapUsd / 100 : undefined,
        currentMonthUsd: pm.currentMonthUsd ? pm.currentMonthUsd / 100 : undefined,
        dailyTokenLimit: pm.dailyTokenLimit,
        monthlyTokenLimit: pm.monthlyTokenLimit,
      };
    });

    planAssociations.sort((a, b) => a.priority - b.priority);

    return {
      modelId: args.modelId,
      provider,
      enabled: planModels.some((pm) => pm.enabled),
      plans: planAssociations,
      usage: {
        monthUsd: Math.round(monthUsd * 100) / 100,
        totalTokens,
      },
    };
  },
});

/**
 * User-facing query: returns enabled models for the current user's plan.
 * Used by the model selector dropdown in the chat input.
 * Returns multiplier and badge from the governance models table for tier display.
 */
export const getMyAvailableModels = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return {
        allowedModels: [],
        defaultAutoModelId: null,
        userPlan: "free",
      };
    }

    const user = await requireCurrentUser(ctx);
    const planSlug = user.plan || "pro";

    // Fetch enabled planModels for this plan using the composite index
    const planModels = await ctx.db
      .query("planModels")
      .withIndex("by_planId_enabled", (q: any) =>
        q.eq("planId", planSlug).eq("enabled", true)
      )
      .collect();

    // Sort by priority (1 = highest)
    planModels.sort((a: any, b: any) => a.priority - b.priority);

    // The first model by priority is the default "Auto" model
    const defaultAutoModelId = planModels.length > 0 ? planModels[0].aiModelId : null;

    // Fetch governance models for multiplier and badge data
    const governanceModels = await ctx.db
      .query("models")
      .withIndex("by_enabled", (q: any) => q.eq("enabled", true))
      .collect();
    const governanceMap = new Map(governanceModels.map((m: any) => [m.modelId, m]));

    const allowedModels = planModels.map((pm: any) => {
      const governance = governanceMap.get(pm.aiModelId);
      return {
        id: pm.aiModelId,
        priority: pm.priority,
        multiplier: pm.multiplierOverride ?? governance?.multiplier ?? 1,
        badge: governance?.badge ?? null,
      };
    });

    return {
      allowedModels,
      defaultAutoModelId,
      userPlan: planSlug,
    };
  },
});

/**
 * Public query: returns enabled models grouped by tier for the docs page.
 * No auth required — used on /docs to show the model tier table.
 */
export const getPublicModelTiers = query({
  args: {},
  handler: async (ctx) => {
    // Fetch all enabled governance models
    const governanceModels = await ctx.db
      .query("models")
      .withIndex("by_enabled", (q: any) => q.eq("enabled", true))
      .collect();

    // Fetch all enabled planModels to build plan associations
    const allPlanModels = await ctx.db
      .query("planModels")
      .collect();

    // Build plan association map: modelId -> plan slugs
    const planAssociations = new Map<string, string[]>();
    for (const pm of allPlanModels) {
      if (!pm.enabled) continue;
      const existing = planAssociations.get(pm.aiModelId) || [];
      existing.push(pm.planId);
      planAssociations.set(pm.aiModelId, existing);
    }

    const models = governanceModels
      .filter((m: any) => planAssociations.has(m.modelId))
      .map((m: any) => ({
        modelId: m.modelId,
        multiplier: m.multiplier,
        badge: m.badge ?? null,
        plans: planAssociations.get(m.modelId) ?? [],
      }));

    // Sort by multiplier ascending, then modelId
    models.sort((a: any, b: any) => a.multiplier - b.multiplier || a.modelId.localeCompare(b.modelId));

    return models;
  },
});
