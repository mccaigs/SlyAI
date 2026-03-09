import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { internal } from "../_generated/api";
import { requireAdminRole } from "../adminAuditLog";

const DEFAULT_CURRENCY = "GBP";

const nullableNumber = v.union(v.number(), v.null());

const pricingUpdateValidator = v.object({
  planSlug: v.string(),
  monthlyPrice: v.optional(nullableNumber), // major unit (e.g. 19.00 GBP)
  monthlyCredits: v.optional(nullableNumber),
  isHighlighted: v.optional(v.boolean()),
  isPublic: v.optional(v.boolean()),
});

const modelUpdateValidator = v.object({
  planSlug: v.string(),
  modelId: v.string(),
  enabled: v.optional(v.boolean()),
  multiplier: v.optional(nullableNumber),
  maxTokensPerRequest: v.optional(nullableNumber),
});

const featureUpdateValidator = v.object({
  planSlug: v.string(),
  featureSlug: v.string(),
  enabled: v.boolean(),
});

const limitsUpdateValidator = v.object({
  planSlug: v.string(),
  chatResponsesPerMonth: v.optional(nullableNumber),
  agentInvocationsPerMonth: v.optional(nullableNumber),
  fileUploadsPerMonth: v.optional(nullableNumber),
  storageLimitMb: v.optional(nullableNumber),
  deepSearchEnabled: v.optional(v.boolean()),
});

type NumericLimitField =
  | "chatResponsesPerMonth"
  | "agentInvocationsPerMonth"
  | "fileUploadsPerMonth"
  | "storageLimitMb";

function key(...parts: string[]): string {
  return parts.join("::");
}

function normalizeCurrency(input: string | undefined): string {
  if (!input) return DEFAULT_CURRENCY;
  const normalized = input.trim().toUpperCase();
  return normalized.length === 0 ? DEFAULT_CURRENCY : normalized;
}

function ensureNonNegativeNumber(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative number`);
  }
}

function ensureNonNegativeInteger(value: number, label: string): void {
  ensureNonNegativeNumber(value, label);
  if (!Number.isInteger(value)) {
    throw new Error(`${label} must be an integer`);
  }
}

function ensurePositiveNumber(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be greater than 0`);
  }
}

/**
 * Batched save mutation for the admin plan comparison matrix.
 * Applies changes across plans, prices, plan-model config, features, and limits.
 */
export const savePlanComparisonMatrix = mutation({
  args: {
    currency: v.optional(v.string()),
    pricing: v.array(pricingUpdateValidator),
    modelAccess: v.array(modelUpdateValidator),
    featureToggles: v.array(featureUpdateValidator),
    limits: v.array(limitsUpdateValidator),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);
    const now = Date.now();
    const currency = normalizeCurrency(args.currency);

    const [plans, planPrices, planModels, planFeatures, planLimits] = await Promise.all([
      ctx.db.query("plans").collect(),
      ctx.db.query("planPrices").collect(),
      ctx.db.query("planModels").collect(),
      ctx.db.query("planFeatures").collect(),
      ctx.db.query("planLimits").collect(),
    ]);

    const plansBySlug = new Map(plans.map((plan) => [plan.slug, plan]));
    const priceByKey = new Map(planPrices.map((price) => [key(price.planSlug, price.currency), price]));
    const planModelByKey = new Map(planModels.map((row) => [key(row.planId, row.aiModelId), row]));
    const planFeatureByKey = new Map(
      planFeatures.map((row) => [key(row.planSlug, row.featureSlug), row]),
    );

    const latestPlanLimitBySlug = new Map<string, (typeof planLimits)[number]>();
    for (const row of planLimits) {
      const existing = latestPlanLimitBySlug.get(row.planSlug);
      if (!existing || row.updatedAt > existing.updatedAt) {
        latestPlanLimitBySlug.set(row.planSlug, row);
      }
    }

    // Guardrail: matrix save must leave at least one active/public plan.
    const activePlans = plans.filter((plan) => plan.isActive);
    if (activePlans.length > 0) {
      const projectedPublic = new Map(activePlans.map((plan) => [plan.slug, plan.isPublic]));
      for (const update of args.pricing) {
        if (typeof update.isPublic === "boolean" && projectedPublic.has(update.planSlug)) {
          projectedPublic.set(update.planSlug, update.isPublic);
        }
      }

      const anyPublic = Array.from(projectedPublic.values()).some(Boolean);
      if (!anyPublic) {
        throw new Error("At least one active plan must remain public.");
      }
    }

    const changes = {
      plans: 0,
      prices: 0,
      models: 0,
      features: 0,
      limits: 0,
      featureAuditLogs: 0,
    };

    // ---- Pricing + core plan fields ----
    for (const update of args.pricing) {
      const plan = plansBySlug.get(update.planSlug);
      if (!plan) {
        throw new Error(`Plan not found: ${update.planSlug}`);
      }

      const planPatch: Record<string, unknown> = {};

      if (update.monthlyCredits !== undefined) {
        if (update.monthlyCredits !== null) {
          ensureNonNegativeInteger(update.monthlyCredits, "monthlyCredits");
        }
        const nextCredits =
          update.monthlyCredits === null ? undefined : update.monthlyCredits;
        if (plan.monthlyCredits !== nextCredits) {
          planPatch.monthlyCredits = nextCredits;
        }
      }

      if (
        typeof update.isHighlighted === "boolean" &&
        plan.isHighlighted !== update.isHighlighted
      ) {
        planPatch.isHighlighted = update.isHighlighted;
      }

      if (typeof update.isPublic === "boolean" && plan.isPublic !== update.isPublic) {
        planPatch.isPublic = update.isPublic;
      }

      if (Object.keys(planPatch).length > 0) {
        await ctx.db.patch(plan._id, {
          ...planPatch,
          updatedAt: now,
        });
        changes.plans += 1;
      }

      if (update.monthlyPrice !== undefined) {
        if (update.monthlyPrice !== null) {
          ensureNonNegativeNumber(update.monthlyPrice, "monthlyPrice");
        }

        const priceLookupKey = key(update.planSlug, currency);
        const existingPrice = priceByKey.get(priceLookupKey);

        if (update.monthlyPrice === null) {
          if (existingPrice) {
            await ctx.db.delete(existingPrice._id);
            priceByKey.delete(priceLookupKey);
            changes.prices += 1;
          }
          continue;
        }

        const nextAmountMinor = Math.round(update.monthlyPrice * 100);
        if (existingPrice) {
          if (existingPrice.amount !== nextAmountMinor) {
            await ctx.db.patch(existingPrice._id, {
              amount: nextAmountMinor,
              updatedAt: now,
            });
            changes.prices += 1;
          }
        } else {
          await ctx.db.insert("planPrices", {
            planSlug: update.planSlug,
            currency,
            amount: nextAmountMinor,
            createdAt: now,
            updatedAt: now,
          });
          changes.prices += 1;
        }
      }
    }

    // ---- AI model access ----
    const nextPriorityByPlan = new Map<string, number>();
    for (const row of planModels) {
      const current = nextPriorityByPlan.get(row.planId) ?? 0;
      if (row.priority > current) {
        nextPriorityByPlan.set(row.planId, row.priority);
      }
    }

    for (const update of args.modelAccess) {
      if (!plansBySlug.has(update.planSlug)) {
        throw new Error(`Plan not found: ${update.planSlug}`);
      }

      if (update.multiplier !== undefined && update.multiplier !== null) {
        ensurePositiveNumber(update.multiplier, "multiplier");
      }
      if (update.maxTokensPerRequest !== undefined && update.maxTokensPerRequest !== null) {
        ensureNonNegativeInteger(update.maxTokensPerRequest, "maxTokensPerRequest");
      }

      const rowKey = key(update.planSlug, update.modelId);
      const existing = planModelByKey.get(rowKey);

      if (existing) {
        const patch: Record<string, unknown> = {};

        if (typeof update.enabled === "boolean" && existing.enabled !== update.enabled) {
          patch.enabled = update.enabled;
        }

        if (update.multiplier !== undefined) {
          const nextMultiplier =
            update.multiplier === null ? undefined : update.multiplier;
          if (existing.multiplierOverride !== nextMultiplier) {
            patch.multiplierOverride = nextMultiplier;
          }
        }

        if (update.maxTokensPerRequest !== undefined) {
          const nextMaxTokens =
            update.maxTokensPerRequest === null
              ? undefined
              : update.maxTokensPerRequest;
          if (existing.maxTokens !== nextMaxTokens) {
            patch.maxTokens = nextMaxTokens;
          }
        }

        if (Object.keys(patch).length > 0) {
          await ctx.db.patch(existing._id, {
            ...patch,
            updatedAt: now,
          });
          changes.models += 1;
        }
        continue;
      }

      const enabled = update.enabled ?? false;
      const multiplierOverride =
        update.multiplier === undefined || update.multiplier === null
          ? undefined
          : update.multiplier;
      const maxTokens =
        update.maxTokensPerRequest === undefined || update.maxTokensPerRequest === null
          ? undefined
          : update.maxTokensPerRequest;

      const shouldCreate = enabled || multiplierOverride !== undefined || maxTokens !== undefined;
      if (!shouldCreate) {
        continue;
      }

      const nextPriority = (nextPriorityByPlan.get(update.planSlug) ?? 0) + 1;
      nextPriorityByPlan.set(update.planSlug, nextPriority);

      const insertedId = await ctx.db.insert("planModels", {
        planId: update.planSlug,
        aiModelId: update.modelId,
        priority: nextPriority,
        enabled,
        maxTokens,
        multiplierOverride,
        createdAt: now,
        updatedAt: now,
      });

      planModelByKey.set(rowKey, {
        _id: insertedId,
        planId: update.planSlug,
        aiModelId: update.modelId,
        priority: nextPriority,
        enabled,
        maxTokens,
        multiplierOverride,
        createdAt: now,
        updatedAt: now,
      } as (typeof planModels)[number]);

      changes.models += 1;
    }

    // ---- Feature toggles ----
    for (const update of args.featureToggles) {
      const plan = plansBySlug.get(update.planSlug);
      if (!plan) {
        throw new Error(`Plan not found: ${update.planSlug}`);
      }

      const rowKey = key(update.planSlug, update.featureSlug);
      const existing = planFeatureByKey.get(rowKey);
      const previousEnabled = existing?.enabled;

      if (existing) {
        if (existing.enabled === update.enabled) {
          continue;
        }

        await ctx.db.patch(existing._id, {
          enabled: update.enabled,
          updatedAt: now,
        });
      } else {
        const insertedId = await ctx.db.insert("planFeatures", {
          planSlug: update.planSlug,
          featureSlug: update.featureSlug,
          enabled: update.enabled,
          createdAt: now,
          updatedAt: now,
        });
        planFeatureByKey.set(rowKey, {
          _id: insertedId,
          planSlug: update.planSlug,
          featureSlug: update.featureSlug,
          enabled: update.enabled,
          createdAt: now,
          updatedAt: now,
        } as (typeof planFeatures)[number]);
      }

      changes.features += 1;

      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: update.enabled ? "planFeature.enable" : "planFeature.disable",
        targetType: "PlanFeature",
        targetId: `${update.planSlug}:${update.featureSlug}`,
        summary: `${update.enabled ? "Enabled" : "Disabled"} feature ${update.featureSlug} for plan ${plan.name} (${plan.slug})`,
        metadata: {
          planSlug: update.planSlug,
          planName: plan.name,
          featureSlug: update.featureSlug,
          previousEnabled: previousEnabled ?? null,
          newEnabled: update.enabled,
        },
        success: true,
        errorMessage: undefined,
      });

      changes.featureAuditLogs += 1;
    }

    // ---- Limits ----
    for (const update of args.limits) {
      if (!plansBySlug.has(update.planSlug)) {
        throw new Error(`Plan not found: ${update.planSlug}`);
      }

      const existing = latestPlanLimitBySlug.get(update.planSlug);
      const patch: Record<string, unknown> = {};

      const numericFields: NumericLimitField[] = [
        "chatResponsesPerMonth",
        "agentInvocationsPerMonth",
        "fileUploadsPerMonth",
        "storageLimitMb",
      ];

      for (const field of numericFields) {
        const nextValue = update[field];
        if (nextValue === undefined) {
          continue;
        }
        if (nextValue !== null) {
          ensureNonNegativeInteger(nextValue, String(field));
        }
        const normalized = nextValue === null ? undefined : nextValue;
        if ((existing as Record<string, unknown> | undefined)?.[field] !== normalized) {
          patch[field] = normalized;
        }
      }

      if (typeof update.deepSearchEnabled === "boolean") {
        if (existing?.deepSearchEnabled !== update.deepSearchEnabled) {
          patch.deepSearchEnabled = update.deepSearchEnabled;
        }
      }

      if (Object.keys(patch).length === 0) {
        continue;
      }

      if (existing) {
        await ctx.db.patch(existing._id, {
          ...patch,
          updatedAt: now,
        });
      } else {
        const insertedId = await ctx.db.insert("planLimits", {
          planSlug: update.planSlug,
          chatResponsesPerMonth:
            patch.chatResponsesPerMonth as number | undefined,
          agentInvocationsPerMonth:
            patch.agentInvocationsPerMonth as number | undefined,
          fileUploadsPerMonth: patch.fileUploadsPerMonth as number | undefined,
          storageLimitMb: patch.storageLimitMb as number | undefined,
          deepSearchEnabled: patch.deepSearchEnabled as boolean | undefined,
          createdAt: now,
          updatedAt: now,
        });

        latestPlanLimitBySlug.set(update.planSlug, {
          _id: insertedId,
          planSlug: update.planSlug,
          chatResponsesPerMonth:
            patch.chatResponsesPerMonth as number | undefined,
          agentInvocationsPerMonth:
            patch.agentInvocationsPerMonth as number | undefined,
          fileUploadsPerMonth: patch.fileUploadsPerMonth as number | undefined,
          storageLimitMb: patch.storageLimitMb as number | undefined,
          deepSearchEnabled: patch.deepSearchEnabled as boolean | undefined,
          createdAt: now,
          updatedAt: now,
        } as (typeof planLimits)[number]);
      }

      changes.limits += 1;
    }

    return {
      success: true,
      currency,
      changes,
    };
  },
});
