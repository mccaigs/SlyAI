import { mutation } from "../_generated/server";

const BILLING_CONFIG_KEY = "default";

function inferModelType(modelId: string): "text" | "image" | "code" | "embedding" | "tool" {
  const normalized = modelId.toLowerCase();
  if (normalized.includes("image")) return "image";
  if (normalized.includes("code")) return "code";
  if (normalized.includes("embed")) return "embedding";
  if (
    normalized.includes("tool") ||
    normalized.includes("search") ||
    normalized.includes("browser") ||
    normalized.includes("retrieval")
  ) {
    return "tool";
  }
  return "text";
}

/**
 * One-time/backfill seeding for credit governance.
 * - Ensures billingConfig(default) exists
 * - Creates global model policies from existing planModels if missing
 */
export const seedModelGovernance = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    // Ensure billing config exists.
    const existingBillingConfig = await ctx.db
      .query("billingConfig")
      .withIndex("by_key", (q) => q.eq("key", BILLING_CONFIG_KEY))
      .first();

    if (!existingBillingConfig) {
      await ctx.db.insert("billingConfig", {
        key: BILLING_CONFIG_KEY,
        internalUnitUsd: 0.01,
        updatedAt: now,
      });
    }

    const planModels = await ctx.db.query("planModels").collect();
    const uniqueModelIds = new Set(planModels.map((pm) => pm.aiModelId));

    let insertedModels = 0;
    let existingModels = 0;
    for (const modelId of uniqueModelIds) {
      const existing = await ctx.db
        .query("models")
        .withIndex("by_modelId", (q) => q.eq("modelId", modelId))
        .first();

      if (existing) {
        existingModels++;
        continue;
      }

      await ctx.db.insert("models", {
        modelId,
        type: inferModelType(modelId),
        enabled: true,
        multiplier: 1,
        bufferFactor: 1.2,
        createdAt: now,
        updatedAt: now,
      });
      insertedModels++;
    }

    return {
      success: true,
      billingConfig: existingBillingConfig ? "existing" : "inserted",
      models: {
        inserted: insertedModels,
        existing: existingModels,
      },
    };
  },
});
