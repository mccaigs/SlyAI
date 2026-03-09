import { query } from "./_generated/server";
import { v } from "convex/values";

const DEFAULT_CURRENCY = "GBP";
const DEFAULT_INTERNAL_UNIT_USD = 0.01;
const BILLING_CONFIG_KEY = "default";

const LIMIT_DEFINITIONS = [
  { key: "chatResponsesPerMonth", label: "Chat Responses / Month", type: "number" as const },
  { key: "agentInvocationsPerMonth", label: "Agent Invocations / Month", type: "number" as const },
  { key: "fileUploadsPerMonth", label: "File Uploads / Month", type: "number" as const },
  { key: "storageLimitMb", label: "Storage Limit (MB)", type: "number" as const },
  { key: "deepSearchEnabled", label: "Deep Search Enabled", type: "toggle" as const },
] as const;

function normalizeCurrency(input?: string): string {
  if (!input) return DEFAULT_CURRENCY;
  const normalized = input.trim().toUpperCase();
  return normalized.length === 0 ? DEFAULT_CURRENCY : normalized;
}

function toPriceMajor(amountMinor: number): number {
  return Number((amountMinor / 100).toFixed(2));
}

function compositeKey(...parts: string[]): string {
  return parts.join("::");
}

/**
 * Get all plans for admin view
 * Read-only query - no mutations
 */
export const getAdminPlans = query({
  args: {},
  handler: async (ctx) => {
    const plans = await ctx.db
      .query("plans")
      .withIndex("by_displayOrder")
      .collect();

    return plans.map((plan) => ({
      _id: plan._id,
      slug: plan.slug,
      name: plan.name,
      brand: plan.brand,
      description: plan.description,
      isActive: plan.isActive,
      isPublic: plan.isPublic,
      isHighlighted: plan.isHighlighted,
      isFairUse: plan.isFairUse,
      displayOrder: plan.displayOrder,
      defaultAutoModelId: plan.defaultAutoModelId,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    }));
  },
});

/**
 * Get single plan details by slug
 */
export const getAdminPlan = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const plan = await ctx.db
      .query("plans")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();

    if (!plan) {
      return null;
    }

    return {
      _id: plan._id,
      slug: plan.slug,
      name: plan.name,
      brand: plan.brand,
      description: plan.description,
      isActive: plan.isActive,
      isPublic: plan.isPublic,
      isHighlighted: plan.isHighlighted,
      isFairUse: plan.isFairUse,
      displayOrder: plan.displayOrder,
      defaultAutoModelId: plan.defaultAutoModelId,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
  },
});

/**
 * Full comparison matrix payload for admin plans management.
 * Fully dynamic from plans + prices + models + feature toggles + limits.
 */
export const getPlanComparisonMatrix = query({
  args: {
    currency: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const currency = normalizeCurrency(args.currency);

    const [plans, planPrices, planModels, models, planFeatures, planLimits, billingConfig] =
      await Promise.all([
        ctx.db.query("plans").withIndex("by_displayOrder").collect(),
        ctx.db.query("planPrices").collect(),
        ctx.db.query("planModels").collect(),
        ctx.db.query("models").collect(),
        ctx.db.query("planFeatures").collect(),
        ctx.db.query("planLimits").collect(),
        ctx.db
          .query("billingConfig")
          .withIndex("by_key", (q) => q.eq("key", BILLING_CONFIG_KEY))
          .first(),
      ]);

    const activePlans = plans
      .filter((plan) => plan.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const planSlugSet = new Set(activePlans.map((plan) => plan.slug));

    const planPricesForMatrix = planPrices.filter((price) => planSlugSet.has(price.planSlug));
    const pricesByPlanCurrency = new Map<string, (typeof planPricesForMatrix)[number]>();
    for (const price of planPricesForMatrix) {
      pricesByPlanCurrency.set(compositeKey(price.planSlug, price.currency), price);
    }

    const matrixPlans = activePlans.map((plan) => {
      const selectedPrice =
        pricesByPlanCurrency.get(compositeKey(plan.slug, currency)) ??
        pricesByPlanCurrency.get(compositeKey(plan.slug, DEFAULT_CURRENCY)) ??
        planPricesForMatrix.find((price) => price.planSlug === plan.slug) ??
        null;

      return {
        slug: plan.slug,
        name: plan.name,
        monthlyPrice: selectedPrice ? toPriceMajor(selectedPrice.amount) : null,
        monthlyCredits:
          typeof plan.monthlyCredits === "number" ? plan.monthlyCredits : null,
        isHighlighted: plan.isHighlighted,
        isPublic: plan.isPublic,
      };
    });

    const planModelsForMatrix = planModels.filter((planModel) =>
      planSlugSet.has(planModel.planId),
    );
    const planModelByKey = new Map<string, (typeof planModelsForMatrix)[number]>();
    for (const row of planModelsForMatrix) {
      planModelByKey.set(compositeKey(row.planId, row.aiModelId), row);
    }

    const enabledModelIds = new Set(models.filter((model) => model.enabled).map((model) => model.modelId));
    for (const row of planModelsForMatrix) {
      if (row.enabled) {
        enabledModelIds.add(row.aiModelId);
      }
    }

    const modelRows = Array.from(enabledModelIds)
      .sort((a, b) => a.localeCompare(b))
      .map((modelId) => ({
        modelId,
        plans: matrixPlans.map((plan) => {
          const row = planModelByKey.get(compositeKey(plan.slug, modelId));
          return {
            planSlug: plan.slug,
            enabled: row?.enabled ?? false,
            multiplier:
              typeof row?.multiplierOverride === "number" ? row.multiplierOverride : 1,
            maxTokensPerRequest:
              typeof row?.maxTokens === "number" ? row.maxTokens : null,
          };
        }),
      }));

    const planFeaturesForMatrix = planFeatures.filter((feature) =>
      planSlugSet.has(feature.planSlug),
    );
    const featureSlugs = Array.from(
      new Set(planFeaturesForMatrix.map((feature) => feature.featureSlug)),
    ).sort((a, b) => a.localeCompare(b));
    const featureByKey = new Map<string, (typeof planFeaturesForMatrix)[number]>();
    for (const feature of planFeaturesForMatrix) {
      featureByKey.set(compositeKey(feature.planSlug, feature.featureSlug), feature);
    }

    const featureRows = featureSlugs.map((featureSlug) => ({
      featureSlug,
      plans: matrixPlans.map((plan) => ({
        planSlug: plan.slug,
        enabled: featureByKey.get(compositeKey(plan.slug, featureSlug))?.enabled ?? false,
      })),
    }));

    const planLimitsBySlug = new Map<string, (typeof planLimits)[number]>();
    for (const row of planLimits) {
      if (!planSlugSet.has(row.planSlug)) {
        continue;
      }
      const existing = planLimitsBySlug.get(row.planSlug);
      if (!existing || row.updatedAt > existing.updatedAt) {
        planLimitsBySlug.set(row.planSlug, row);
      }
    }

    const limitRows = LIMIT_DEFINITIONS.map((definition) => ({
      key: definition.key,
      label: definition.label,
      type: definition.type,
      plans: matrixPlans.map((plan) => {
        const row = planLimitsBySlug.get(plan.slug);
        const rawValue = row ? (row as Record<string, unknown>)[definition.key] : undefined;
        if (definition.type === "toggle") {
          return {
            planSlug: plan.slug,
            value: rawValue === true,
          };
        }
        return {
          planSlug: plan.slug,
          value: typeof rawValue === "number" ? rawValue : null,
        };
      }),
    }));

    const internalUnitUsd =
      typeof billingConfig?.internalUnitUsd === "number" && billingConfig.internalUnitUsd > 0
        ? billingConfig.internalUnitUsd
        : DEFAULT_INTERNAL_UNIT_USD;

    return {
      currency,
      internalUnitUsd,
      plans: matrixPlans,
      models: modelRows,
      features: featureRows,
      limits: limitRows,
    };
  },
});
