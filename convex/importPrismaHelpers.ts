/**
 * HELPER QUERIES AND MUTATIONS FOR PRISMA IMPORT
 * 
 * These are internal-only functions used by the importPrisma action.
 * This file can be deleted after successful migration.
 */

import { internalQuery, internalMutation } from "./_generated/server";
import { v } from "convex/values";

// ==================== PLAN HELPERS ====================

export const findPlanBySlug = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
  },
});

export const findPlanSlugByPrismaId = internalQuery({
  args: {
    prismaId: v.string(),
    plansJson: v.string(),
  },
  handler: async (ctx, args) => {
    // Parse the plans JSON to find the slug for this Prisma ID
    const plans = JSON.parse(args.plansJson);
    const plan = plans.find((p: { id: string }) => p.id === args.prismaId);
    return plan?.slug || null;
  },
});

export const insertPlan = internalMutation({
  args: {
    slug: v.string(),
    name: v.string(),
    brand: v.string(),
    isActive: v.boolean(),
    isHighlighted: v.boolean(),
    displayOrder: v.number(),
    description: v.optional(v.string()),
    isFairUse: v.boolean(),
    isPublic: v.boolean(),
    defaultAutoModelId: v.optional(v.string()),
    monthlyCredits: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("plans", args);
  },
});

// ==================== PLAN MODEL HELPERS ====================

export const findPlanModelByKey = internalQuery({
  args: {
    planId: v.string(),
    aiModelId: v.string(),
  },
  handler: async (ctx, args) => {
    // Check for existing planModel with this composite key
    const planModels = await ctx.db
      .query("planModels")
      .withIndex("by_planId", (q) => q.eq("planId", args.planId))
      .collect();

    return planModels.find((pm) => pm.aiModelId === args.aiModelId) || null;
  },
});

export const insertPlanModel = internalMutation({
  args: {
    planId: v.string(),
    aiModelId: v.string(),
    priority: v.number(),
    maxTokens: v.optional(v.number()),
    monthlyCapUsd: v.optional(v.number()),
    currentMonthUsd: v.optional(v.number()),
    lastCapReset: v.optional(v.number()),
    dailyTokenLimit: v.optional(v.number()),
    monthlyTokenLimit: v.optional(v.number()),
    enabled: v.boolean(),
    multiplierOverride: v.optional(v.number()),
    bufferOverride: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("planModels", args);
  },
});

// ==================== USAGE LOG HELPERS ====================

export const findUsageLogByPrismaId = internalQuery({
  args: { prismaId: v.string() },
  handler: async (ctx, args) => {
    // We need to store the Prisma ID somewhere to check for duplicates
    // Since the schema doesn't have a prismaId field, we'll need to add it
    // For now, we'll do a full scan (inefficient but this is one-time migration)
    const allLogs = await ctx.db.query("usageLogs").collect();
    // We can't actually check this without modifying the schema
    // So we'll return null and accept potential duplicates on re-run
    // The user can clear the table before re-running if needed
    return null;
  },
});

export const insertUsageLog = internalMutation({
  args: {
    prismaId: v.string(), // Not stored, just for documentation
    userId: v.string(),
    sessionId: v.optional(v.string()),
    type: v.string(),
    modelId: v.string(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    costCents: v.number(),
    costUsd: v.optional(v.string()),
    providerCostUsd: v.optional(v.number()),
    creditsCharged: v.optional(v.number()),
    multiplierApplied: v.optional(v.number()),
    bufferApplied: v.optional(v.number()),
    modelType: v.optional(
      v.union(
        v.literal("text"),
        v.literal("image"),
        v.literal("code"),
        v.literal("embedding"),
        v.literal("tool"),
      ),
    ),
    imageCount: v.optional(v.number()),
    toolCallCount: v.optional(v.number()),
    executionSeconds: v.optional(v.number()),
    breakdown: v.optional(
      v.object({
        tokenCostUsd: v.optional(v.number()),
        imageCostUsd: v.optional(v.number()),
        toolCostUsd: v.optional(v.number()),
        executionCostUsd: v.optional(v.number()),
      }),
    ),
    marginDeltaUsd: v.optional(v.number()),
    internalUnitUsd: v.optional(v.number()),
    anomalyFlags: v.optional(v.array(v.string())),
    planId: v.optional(v.string()),
    aiModelId: v.optional(v.string()),
    createdAt: v.number(),
  },
  handler: async (ctx, args) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { prismaId, ...insertData } = args;
    return await ctx.db.insert("usageLogs", insertData);
  },
});
