// convex/usageEnforcement.ts
// Usage governance + credit billing enforcement (DB-driven)
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  buildBillingComputation,
  calculateCredits,
  resolveEffectivePolicy,
  validatePolicyCaps,
  type CreditEngineConfig,
  type ModelPolicy,
  type ModelType,
} from "../lib/billing/creditEngine";

const MODEL_TYPE_VALIDATOR = v.union(
  v.literal("text"),
  v.literal("image"),
  v.literal("code"),
  v.literal("embedding"),
  v.literal("tool"),
);

const BILLING_CONFIG_KEY = "default";
const DEFAULT_INTERNAL_UNIT_USD = 0.01;
const DEFAULT_MULTIPLIER = 1;
const DEFAULT_BUFFER_FACTOR = 1.2;
const COST_SPIKE_MULTIPLIER = 5;
const MIN_HISTORY_FOR_SPIKE_CHECK = 5;

type AuthenticatedUser = {
  _id: { toString(): string };
  role: "USER" | "ADMIN" | "SUPERADMIN";
  plan?: string;
  subject?: string;
};

type ResolvedPolicy = ModelPolicy & {
  planAllowed: boolean;
};

function getCurrentMonthStart(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
}

function normalizeNonNegativeNumber(value: unknown, fallback = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return value < 0 ? fallback : value;
}

function parseProviderCostUsd(input: {
  providerCostUsd?: number;
  costUsd?: string;
  costCents?: number;
}): number {
  if (typeof input.providerCostUsd === "number" && Number.isFinite(input.providerCostUsd)) {
    return Math.max(0, input.providerCostUsd);
  }

  if (typeof input.costUsd === "string") {
    const parsed = Number.parseFloat(input.costUsd);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  if (typeof input.costCents === "number" && Number.isFinite(input.costCents)) {
    return Math.max(0, input.costCents / 100);
  }

  return 0;
}

function minDefined(a?: number, b?: number): number | undefined {
  if (typeof a === "number" && typeof b === "number") {
    return Math.min(a, b);
  }
  return typeof a === "number" ? a : b;
}

function inferModelTypeFromUsageType(type: string | undefined): ModelType {
  const normalized = (type ?? "").toLowerCase();
  if (normalized.includes("image")) return "image";
  if (normalized.includes("code")) return "code";
  if (normalized.includes("embed")) return "embedding";
  if (
    normalized.includes("tool") ||
    normalized.includes("search") ||
    normalized.includes("browser") ||
    normalized.includes("retrieval") ||
    normalized.includes("classification")
  ) {
    return "tool";
  }
  return "text";
}

async function requireAuthenticatedUser(ctx: any): Promise<AuthenticatedUser | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  return user ?? null;
}

async function resolveBillingConfig(ctx: any): Promise<CreditEngineConfig> {
  const config = await ctx.db
    .query("billingConfig")
    .withIndex("by_key", (q: any) => q.eq("key", BILLING_CONFIG_KEY))
    .first();

  const internalUnitUsd =
    typeof config?.internalUnitUsd === "number" && config.internalUnitUsd > 0
      ? config.internalUnitUsd
      : DEFAULT_INTERNAL_UNIT_USD;

  return { internalUnitUsd };
}

async function resolvePlanMonthlyCredits(ctx: any, planId: string): Promise<number | null> {
  const plan = await ctx.db
    .query("plans")
    .withIndex("by_slug", (q: any) => q.eq("slug", planId))
    .first();

  if (!plan) {
    return null;
  }

  return typeof plan.monthlyCredits === "number" && plan.monthlyCredits > 0
    ? plan.monthlyCredits
    : null;
}

async function getFulfilledTopupCredits(ctx: any, userId: string): Promise<number> {
  const topups = await ctx.db
    .query("creditTopups")
    .withIndex("by_userId_createdAt", (q: any) => q.eq("userId", userId))
    .collect();

  let total = 0;
  for (const topup of topups) {
    if (topup.status === "fulfilled") {
      total += normalizeNonNegativeNumber(topup.credits, 0);
    }
  }
  return total;
}

async function resolveEffectiveCreditLimit(
  ctx: any,
  planId: string,
  userId: string,
): Promise<number | null> {
  const planCredits = await resolvePlanMonthlyCredits(ctx, planId);
  if (planCredits === null) return null;

  const topupCredits = await getFulfilledTopupCredits(ctx, userId);
  return planCredits + topupCredits;
}

async function resolveModelPolicy(
  ctx: any,
  params: {
    planId: string;
    modelId: string;
    modelType?: ModelType;
  },
): Promise<ResolvedPolicy | null> {
  const [modelDoc, planMappings] = await Promise.all([
    ctx.db
      .query("models")
      .withIndex("by_modelId", (q: any) => q.eq("modelId", params.modelId))
      .first(),
    ctx.db
      .query("planModels")
      .withIndex("by_aiModelId", (q: any) => q.eq("aiModelId", params.modelId))
      .collect(),
  ]);

  const planMapping = planMappings.find((pm: any) => pm.planId === params.planId);
  const allowedPlans = planMappings
    .filter((pm: any) => pm.enabled === true)
    .map((pm: any) => pm.planId);

  if (!modelDoc && !planMapping) {
    return null;
  }

  const type =
    (modelDoc?.type as ModelType | undefined) ??
    params.modelType ??
    inferModelTypeFromUsageType(undefined);

  const planAllowed = allowedPlans.includes(params.planId);
  const globallyEnabled = modelDoc?.enabled ?? true;
  const enabled = globallyEnabled;

  const baseMultiplier =
    typeof modelDoc?.multiplier === "number" && modelDoc.multiplier > 0
      ? modelDoc.multiplier
      : DEFAULT_MULTIPLIER;
  const baseBufferFactor =
    typeof modelDoc?.bufferFactor === "number" && modelDoc.bufferFactor > 0
      ? modelDoc.bufferFactor
      : DEFAULT_BUFFER_FACTOR;

  const basePolicy: ModelPolicy = {
    modelId: params.modelId,
    type,
    enabled,
    multiplier: baseMultiplier,
    bufferFactor: baseBufferFactor,
    allowedPlans,
    maxUsdPerRequest:
      typeof modelDoc?.maxUsdPerRequest === "number" ? modelDoc.maxUsdPerRequest : undefined,
    maxTokensPerRequest: minDefined(
      typeof modelDoc?.maxTokensPerRequest === "number" ? modelDoc.maxTokensPerRequest : undefined,
      typeof planMapping?.maxTokens === "number" ? planMapping.maxTokens : undefined,
    ),
    maxImagesPerRequest:
      typeof modelDoc?.maxImagesPerRequest === "number"
        ? modelDoc.maxImagesPerRequest
        : undefined,
    maxToolCallsPerRequest:
      typeof modelDoc?.maxToolCallsPerRequest === "number"
        ? modelDoc.maxToolCallsPerRequest
        : undefined,
    maxExecutionSeconds:
      typeof modelDoc?.maxExecutionSeconds === "number"
        ? modelDoc.maxExecutionSeconds
        : undefined,
  };

  const effectivePolicy = resolveEffectivePolicy(basePolicy, {
    multiplierOverride:
      typeof planMapping?.multiplierOverride === "number"
        ? planMapping.multiplierOverride
        : undefined,
    bufferOverride:
      typeof planMapping?.bufferOverride === "number"
        ? planMapping.bufferOverride
        : undefined,
  });

  return {
    ...effectivePolicy,
    planAllowed,
  };
}

async function getUserMonthlyCreditUsage(ctx: any, userId: string): Promise<number> {
  const monthStart = getCurrentMonthStart();
  const usageLogs = await ctx.db
    .query("usageLogs")
    .withIndex("by_user_createdAt", (q: any) => q.eq("userId", userId))
    .collect();

  let usedCredits = 0;
  for (const log of usageLogs) {
    if (log.createdAt < monthStart) continue;
    usedCredits += normalizeNonNegativeNumber(log.creditsCharged, 0);
  }

  return usedCredits;
}

async function getHistoricalProviderCostAverage(ctx: any, userId: string): Promise<number> {
  const usageLogs = await ctx.db
    .query("usageLogs")
    .withIndex("by_user_createdAt", (q: any) => q.eq("userId", userId))
    .collect();

  const costs = usageLogs
    .map((log: any) =>
      parseProviderCostUsd({
        providerCostUsd: log.providerCostUsd,
        costUsd: log.costUsd,
        costCents: log.costCents,
      }),
    )
    .filter((cost: number) => cost > 0);

  if (costs.length < MIN_HISTORY_FOR_SPIKE_CHECK) {
    return 0;
  }

  const total = costs.reduce((sum: number, value: number) => sum + value, 0);
  return total / costs.length;
}

async function resolveDefaultModelForPlan(ctx: any, planId: string): Promise<string | null> {
  const plan = await ctx.db
    .query("plans")
    .withIndex("by_slug", (q: any) => q.eq("slug", planId))
    .first();

  if (plan?.defaultAutoModelId) {
    return plan.defaultAutoModelId;
  }

  const planModel = await ctx.db
    .query("planModels")
    .withIndex("by_planId_enabled", (q: any) => q.eq("planId", planId).eq("enabled", true))
    .first();

  return planModel?.aiModelId ?? null;
}

type PreflightParams = {
  modelId: string;
  modelType?: ModelType;
  estimatedCostUsd?: number;
  estimatedTokens?: number;
  imagesRequested?: number;
  toolCalls?: number;
  executionSeconds?: number;
};

async function runPreflightChecks(
  ctx: any,
  user: AuthenticatedUser,
  params: PreflightParams,
) {
  // SUPERADMIN bypass - unlimited access to all models and features
  if (user.role === "SUPERADMIN") {
    return {
      allowed: true as const,
      reason: "superadmin_bypass",
      message: "Super admin has unlimited access.",
      bypass: true,
    };
  }

  const planId = user.plan ?? "free";
  const policy = await resolveModelPolicy(ctx, {
    planId,
    modelId: params.modelId,
    modelType: params.modelType,
  });

  if (!policy) {
    return {
      allowed: false as const,
      reason: "policy_not_found",
      message: `No billing policy found for model ${params.modelId}.`,
    };
  }

  if (!policy.enabled) {
    return {
      allowed: false as const,
      reason: "model_disabled",
      message: "This model is currently disabled.",
      policy,
    };
  }

  if (!policy.planAllowed) {
    return {
      allowed: false as const,
      reason: "plan_not_allowed",
      message: "This model is not available for your current plan.",
      policy,
    };
  }

  const estimatedTokens = normalizeNonNegativeNumber(params.estimatedTokens, 0);
  const imagesRequested = normalizeNonNegativeNumber(params.imagesRequested, 0);
  const toolCalls = normalizeNonNegativeNumber(params.toolCalls, 0);
  const executionSeconds = normalizeNonNegativeNumber(params.executionSeconds, 0);
  const estimatedCostUsd = normalizeNonNegativeNumber(params.estimatedCostUsd, 0);

  const capViolation = validatePolicyCaps(policy, {
    tokens: estimatedTokens,
    images: imagesRequested,
    toolCalls,
    executionSeconds,
    estimatedCostUsd,
  });

  if (capViolation) {
    const capValueByReason: Record<string, number | undefined> = {
      max_tokens_per_request_exceeded: policy.maxTokensPerRequest,
      max_images_per_request_exceeded: policy.maxImagesPerRequest,
      max_tool_calls_per_request_exceeded: policy.maxToolCallsPerRequest,
      max_execution_seconds_exceeded: policy.maxExecutionSeconds,
      max_usd_per_request_exceeded: policy.maxUsdPerRequest,
    };

    const capValue = capValueByReason[capViolation];
    return {
      allowed: false as const,
      reason: capViolation,
      message:
        capViolation === "max_usd_per_request_exceeded"
          ? `Estimated request cost exceeds model USD cap ($${(capValue ?? 0).toFixed(4)}).`
          : `This request exceeds a configured model cap (${capValue ?? "unknown"}).`,
      policy,
    };
  }

  const config = await resolveBillingConfig(ctx);
  const estimatedCredits = calculateCredits(estimatedCostUsd, config, policy);

  const effectiveLimit = await resolveEffectiveCreditLimit(ctx, planId, user._id.toString());
  const usedCredits = await getUserMonthlyCreditUsage(ctx, user._id.toString());
  const remainingCredits = effectiveLimit === null ? null : Math.max(0, effectiveLimit - usedCredits);

  // Check credit limits (SUPERADMIN already bypassed above)
  if (
    effectiveLimit !== null &&
    estimatedCredits > Math.max(0, effectiveLimit - usedCredits)
  ) {
    return {
      allowed: false as const,
      reason: "insufficient_credits",
      message: "Insufficient remaining credits for this request.",
      policy,
      credits: {
        estimated: estimatedCredits,
        used: usedCredits,
        remaining: remainingCredits,
        monthlyLimit: effectiveLimit,
      },
    };
  }

  return {
    allowed: true as const,
    policy,
    config,
    credits: {
      estimated: estimatedCredits,
      used: usedCredits,
      remaining: remainingCredits,
      monthlyLimit: effectiveLimit,
    },
  };
}

/**
 * Get current month's usage for a user
 */
export const getMyUsage = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuthenticatedUser(ctx);
    if (!user) {
      return null;
    }

    const monthStart = getCurrentMonthStart();
    const usageLogs = await ctx.db
      .query("usageLogs")
      .withIndex("by_user_createdAt", (q: any) => q.eq("userId", user._id.toString()))
      .collect();

    const currentMonthLogs = usageLogs.filter((log: any) => log.createdAt >= monthStart);

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCostCents = 0;
    let totalCredits = 0;
    let totalProviderCostUsd = 0;

    for (const log of currentMonthLogs) {
      totalInputTokens += normalizeNonNegativeNumber(log.inputTokens, 0);
      totalOutputTokens += normalizeNonNegativeNumber(log.outputTokens, 0);
      totalCostCents += normalizeNonNegativeNumber(log.costCents, 0);
      totalCredits += normalizeNonNegativeNumber(log.creditsCharged, 0);
      totalProviderCostUsd += parseProviderCostUsd({
        providerCostUsd: log.providerCostUsd,
        costUsd: log.costUsd,
        costCents: log.costCents,
      });
    }

    return {
      monthStart,
      requestCount: currentMonthLogs.length,
      totalInputTokens,
      totalOutputTokens,
      totalTokens: totalInputTokens + totalOutputTokens,
      totalCostCents,
      totalCostUsd: totalCostCents / 100,
      totalCredits,
      totalProviderCostUsd,
    };
  },
});

/**
 * Check usage limits BEFORE making an AI call.
 * Legacy-compatible: if modelId is omitted, it resolves to plan default model.
 */
export const checkUsageLimits = query({
  args: {
    modelId: v.optional(v.string()),
    modelType: v.optional(MODEL_TYPE_VALIDATOR),
    estimatedCostUsd: v.optional(v.number()),
    estimatedTokens: v.optional(v.number()),
    imagesRequested: v.optional(v.number()),
    toolCalls: v.optional(v.number()),
    executionSeconds: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthenticatedUser(ctx);
    if (!user) {
      return {
        allowed: false,
        reason: "not_authenticated",
        message: "Please sign in to use AI features.",
      };
    }

    const planId = user.plan ?? "free";
    const modelId = args.modelId ?? (await resolveDefaultModelForPlan(ctx, planId));

    if (!modelId) {
      return {
        allowed: false,
        reason: "no_model_available",
        message: "No model is configured for your plan.",
      };
    }

    const result = await runPreflightChecks(ctx, user, {
      modelId,
      modelType: args.modelType,
      estimatedCostUsd: args.estimatedCostUsd,
      estimatedTokens: args.estimatedTokens,
      imagesRequested: args.imagesRequested,
      toolCalls: args.toolCalls,
      executionSeconds: args.executionSeconds,
    });

    return {
      ...result,
      modelId,
      planId,
      bypass: user.role === "SUPERADMIN" ? "SUPERADMIN" : undefined,
    };
  },
});

/**
 * Post-response usage logging with unified credit charging.
 * Retains legacy fields and extends logs with billing governance details.
 */
export const logUsage = mutation({
  args: {
    sessionId: v.optional(v.string()),
    type: v.string(),
    modelId: v.string(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    costCents: v.number(),
    costUsd: v.optional(v.string()),

    modelType: v.optional(MODEL_TYPE_VALIDATOR),
    providerCostUsd: v.optional(v.number()),
    imageCount: v.optional(v.number()),
    toolCallCount: v.optional(v.number()),
    executionSeconds: v.optional(v.number()),

    tokenCostUsd: v.optional(v.number()),
    imageCostUsd: v.optional(v.number()),
    toolCostUsd: v.optional(v.number()),
    executionCostUsd: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthenticatedUser(ctx);
    if (!user) {
      throw new Error("Unauthorized: Must be authenticated");
    }

    const now = Date.now();
    const planId = user.plan ?? "free";

    const policy =
      (await resolveModelPolicy(ctx, {
        planId,
        modelId: args.modelId,
        modelType: args.modelType ?? inferModelTypeFromUsageType(args.type),
      })) ??
      ({
        modelId: args.modelId,
        type: args.modelType ?? inferModelTypeFromUsageType(args.type),
        enabled: true,
        multiplier: DEFAULT_MULTIPLIER,
        bufferFactor: DEFAULT_BUFFER_FACTOR,
        allowedPlans: [planId],
        planAllowed: true,
      } satisfies ResolvedPolicy);

    const providerCostUsd = parseProviderCostUsd({
      providerCostUsd: args.providerCostUsd,
      costUsd: args.costUsd,
      costCents: args.costCents,
    });
    const providerCostCents =
      typeof args.costCents === "number" && args.costCents >= 0
        ? Math.ceil(args.costCents)
        : Math.ceil(providerCostUsd * 100);

    const config = await resolveBillingConfig(ctx);
    const billing = buildBillingComputation(providerCostUsd, config, policy, {
      tokenCostUsd: normalizeNonNegativeNumber(args.tokenCostUsd, 0),
      imageCostUsd: normalizeNonNegativeNumber(args.imageCostUsd, 0),
      toolCostUsd: normalizeNonNegativeNumber(args.toolCostUsd, 0),
      executionCostUsd: normalizeNonNegativeNumber(args.executionCostUsd, 0),
    });
    const creditsCharged = billing.creditsCharged;
    const marginDeltaUsd = billing.marginDelta;

    const anomalyFlags: string[] = [];

    if (
      typeof policy.maxUsdPerRequest === "number" &&
      providerCostUsd > policy.maxUsdPerRequest
    ) {
      anomalyFlags.push("max_usd_per_request_exceeded");
    }

    const historicalAverage = await getHistoricalProviderCostAverage(ctx, user._id.toString());
    if (
      historicalAverage > 0 &&
      providerCostUsd > historicalAverage * COST_SPIKE_MULTIPLIER
    ) {
      anomalyFlags.push("provider_cost_spike");
      console.warn(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "WARN",
          event: "provider_cost_spike_detected",
          userId: `${user._id.toString().substring(0, 8)}...`,
          modelId: args.modelId,
          providerCostUsd,
          historicalAverageUsd: historicalAverage,
          multiplierThreshold: COST_SPIKE_MULTIPLIER,
        }),
      );
    }

    const effectiveLimit = await resolveEffectiveCreditLimit(ctx, planId, user._id.toString());
    const usedCreditsBefore = await getUserMonthlyCreditUsage(ctx, user._id.toString());
    const usedCreditsAfter = usedCreditsBefore + creditsCharged;
    const remainingCredits =
      effectiveLimit === null ? null : Math.max(0, effectiveLimit - usedCreditsAfter);

    if (
      user.role !== "SUPERADMIN" &&
      effectiveLimit !== null &&
      usedCreditsAfter > effectiveLimit
    ) {
      anomalyFlags.push("credit_budget_exceeded");
    }

    const totalTokens = normalizeNonNegativeNumber(args.inputTokens, 0) + normalizeNonNegativeNumber(args.outputTokens, 0);
    if (providerCostUsd > 0 && totalTokens === 0) {
      anomalyFlags.push("cost_without_tokens");
    }

    const logId = await ctx.db.insert("usageLogs", {
      userId: user._id.toString(),
      sessionId: args.sessionId,
      type: args.type,
      modelId: args.modelId,
      inputTokens: normalizeNonNegativeNumber(args.inputTokens, 0),
      outputTokens: normalizeNonNegativeNumber(args.outputTokens, 0),
      costCents: providerCostCents,
      costUsd: providerCostUsd.toFixed(6),
      providerCostUsd,
      creditsCharged,
      multiplierApplied: policy.multiplier,
      bufferApplied: policy.bufferFactor,
      modelType: policy.type,
      imageCount: normalizeNonNegativeNumber(args.imageCount, 0),
      toolCallCount: normalizeNonNegativeNumber(args.toolCallCount, 0),
      executionSeconds: normalizeNonNegativeNumber(args.executionSeconds, 0),
      breakdown: billing.breakdown,
      marginDeltaUsd,
      internalUnitUsd: config.internalUnitUsd,
      anomalyFlags: anomalyFlags.length > 0 ? anomalyFlags : undefined,
      planId,
      aiModelId: args.modelId,
      createdAt: now,
    });

    return {
      success: true,
      logId,
      creditsCharged,
      providerCostUsd,
      marginDeltaUsd,
      remainingCredits,
      anomalyFlags,
    };
  },
});

/**
 * Admin query: Get usage summary for all users
 */
export const getAdminUsageSummary = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuthenticatedUser(ctx);
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      throw new Error("Unauthorized: Admin access required");
    }

    const monthStart = getCurrentMonthStart();
    const allLogs = await ctx.db.query("usageLogs").collect();
    const currentMonthLogs = allLogs.filter((log: any) => log.createdAt >= monthStart);

    const userUsage: Record<
      string,
      {
        tokens: number;
        costCents: number;
        requests: number;
        credits: number;
        providerCostUsd: number;
      }
    > = {};

    for (const log of currentMonthLogs) {
      if (!userUsage[log.userId]) {
        userUsage[log.userId] = {
          tokens: 0,
          costCents: 0,
          requests: 0,
          credits: 0,
          providerCostUsd: 0,
        };
      }
      userUsage[log.userId].tokens +=
        normalizeNonNegativeNumber(log.inputTokens, 0) +
        normalizeNonNegativeNumber(log.outputTokens, 0);
      userUsage[log.userId].costCents += normalizeNonNegativeNumber(log.costCents, 0);
      userUsage[log.userId].requests += 1;
      userUsage[log.userId].credits += normalizeNonNegativeNumber(log.creditsCharged, 0);
      userUsage[log.userId].providerCostUsd += parseProviderCostUsd({
        providerCostUsd: log.providerCostUsd,
        costUsd: log.costUsd,
        costCents: log.costCents,
      });
    }

    let totalTokens = 0;
    let totalCostCents = 0;
    let totalRequests = 0;
    let totalCredits = 0;
    let totalProviderCostUsd = 0;

    for (const usage of Object.values(userUsage)) {
      totalTokens += usage.tokens;
      totalCostCents += usage.costCents;
      totalRequests += usage.requests;
      totalCredits += usage.credits;
      totalProviderCostUsd += usage.providerCostUsd;
    }

    return {
      monthStart,
      totalUsers: Object.keys(userUsage).length,
      totalTokens,
      totalCostCents,
      totalCostUsd: totalCostCents / 100,
      totalRequests,
      totalCredits,
      totalProviderCostUsd,
      byUser: userUsage,
    };
  },
});
