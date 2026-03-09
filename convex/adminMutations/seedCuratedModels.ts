import { mutation } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";

const ALL_PLANS = ["pro", "elite", "ultimate"] as const;
const ELITE_UP = ["elite", "ultimate"] as const;
const ULTIMATE_ONLY = ["ultimate"] as const;

const CURATED_MODELS = [
  // ⚡ Quick tier (1x)
  {
    displayName: "GPT-5 Nano",
    modelId: "openai/gpt-5-nano",
    multiplier: 1,
    plans: ALL_PLANS,
    badge: null,
  },
  {
    displayName: "GLM 4.7 Flash",
    modelId: "z-ai/glm-4.7-flash",
    multiplier: 1,
    plans: ALL_PLANS,
    badge: null,
  },
  // 🟢 Smart tier (2x)
  {
    displayName: "Grok 4.1 Fast",
    modelId: "x-ai/grok-4.1-fast",
    multiplier: 2,
    plans: ALL_PLANS,
    badge: null,
  },
  {
    displayName: "Claude Haiku 4.5",
    modelId: "anthropic/claude-haiku-4-5",
    multiplier: 2,
    plans: ALL_PLANS,
    badge: null,
  },
  // 🔵 Deep tier (4x)
  {
    displayName: "Gemini 3 Flash Preview",
    modelId: "google/gemini-3-flash-preview",
    multiplier: 4,
    plans: ALL_PLANS,
    badge: null,
  },
  {
    displayName: "Claude Sonnet 4",
    modelId: "anthropic/claude-sonnet-4",
    multiplier: 4,
    plans: ALL_PLANS,
    badge: "#1 Academia",
  },
  // 🟣 Research tier (8x)
  {
    displayName: "Gemini 3 Pro Preview",
    modelId: "google/gemini-3-pro-preview",
    multiplier: 8,
    plans: ELITE_UP,
    badge: "1M context",
  },
  {
    displayName: "GPT-5.2",
    modelId: "openai/gpt-5.2",
    multiplier: 8,
    plans: ELITE_UP,
    badge: null,
  },
  // 🔴 Max tier (15x)
  {
    displayName: "Claude Opus 4.6",
    modelId: "anthropic/claude-opus-4.6",
    multiplier: 15,
    plans: ULTIMATE_ONLY,
    badge: null,
  },
  {
    displayName: "GPT-5.3 Codex",
    modelId: "openai/gpt-5.3-codex",
    multiplier: 15,
    plans: ULTIMATE_ONLY,
    badge: null,
  },
] as const;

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
 * Idempotent seed mutation to upsert curated AI models into planModels.
 * Safe to re-run:
 *   - Inserts missing planModel + governance rows
 *   - Patches existing rows with updated multiplier / enabled state
 *   - Deletes planModel rows for model IDs no longer in the canonical list
 *   - Deletes governance rows for model IDs no longer in the canonical list
 *     (only if they have no remaining planModel references)
 */
export const seedCuratedModels = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const now = Date.now();
    const canonicalModelIds: Set<string> = new Set(CURATED_MODELS.map((m) => m.modelId));

    let planModelsInserted = 0;
    let planModelsUpdated = 0;
    let planModelsDeleted = 0;
    let governanceInserted = 0;
    let governanceUpdated = 0;
    let governanceDeleted = 0;

    // ---- Upsert governance rows ----
    for (const model of CURATED_MODELS) {
      const existingGovernance = await ctx.db
        .query("models")
        .withIndex("by_modelId", (q) => q.eq("modelId", model.modelId))
        .first();

      if (!existingGovernance) {
        await ctx.db.insert("models", {
          modelId: model.modelId,
          type: inferModelType(model.modelId),
          enabled: true,
          multiplier: model.multiplier,
          bufferFactor: 1.2,
          badge: model.badge ?? undefined,
          createdAt: now,
          updatedAt: now,
        });
        governanceInserted++;
      } else if (
        existingGovernance.multiplier !== model.multiplier ||
        existingGovernance.enabled !== true ||
        existingGovernance.badge !== (model.badge ?? undefined)
      ) {
        await ctx.db.patch(existingGovernance._id, {
          multiplier: model.multiplier,
          enabled: true,
          badge: model.badge ?? undefined,
          updatedAt: now,
        });
        governanceUpdated++;
      }
    }

    // ---- Upsert planModels rows ----
    for (const model of CURATED_MODELS) {
      for (let i = 0; i < model.plans.length; i++) {
        const planId = model.plans[i];

        const existing = await ctx.db
          .query("planModels")
          .withIndex("by_planId_aiModelId", (q) =>
            q.eq("planId", planId).eq("aiModelId", model.modelId)
          )
          .first();

        if (existing) {
          const needsPatch =
            existing.multiplierOverride !== model.multiplier ||
            existing.enabled !== true;
          if (needsPatch) {
            await ctx.db.patch(existing._id, {
              multiplierOverride: model.multiplier,
              enabled: true,
              updatedAt: now,
            });
            planModelsUpdated++;
          }
          continue;
        }

        await ctx.db.insert("planModels", {
          planId,
          aiModelId: model.modelId,
          priority: i + 1,
          enabled: true,
          multiplierOverride: model.multiplier,
          createdAt: now,
          updatedAt: now,
        });
        planModelsInserted++;
      }
    }

    // ---- Delete stale planModels rows ----
    const allPlanModels = await ctx.db.query("planModels").collect();
    for (const row of allPlanModels) {
      if (!canonicalModelIds.has(row.aiModelId as string)) {
        await ctx.db.delete(row._id);
        planModelsDeleted++;
      }
    }

    // ---- Delete stale governance rows (only if no planModels reference them) ----
    const allGovernance = await ctx.db.query("models").collect();
    for (const row of allGovernance) {
      if (!canonicalModelIds.has(row.modelId as string)) {
        const remainingRefs = await ctx.db
          .query("planModels")
          .withIndex("by_aiModelId", (q) => q.eq("aiModelId", row.modelId))
          .first();
        if (!remainingRefs) {
          await ctx.db.delete(row._id);
          governanceDeleted++;
        }
      }
    }

    return {
      success: true,
      planModels: {
        inserted: planModelsInserted,
        updated: planModelsUpdated,
        deleted: planModelsDeleted,
      },
      governance: {
        inserted: governanceInserted,
        updated: governanceUpdated,
        deleted: governanceDeleted,
      },
    };
  },
});
