export type ModelType = "text" | "image" | "code" | "embedding" | "tool";

export interface CreditEngineConfig {
  internalUnitUsd: number; // e.g. 0.01 per credit unit
}

export interface ModelPolicy {
  modelId: string;
  type: ModelType;
  enabled: boolean;

  // Economic tuning
  multiplier: number; // e.g. 1, 4, 8, 12
  bufferFactor: number; // e.g. 1.1-1.5 for safety

  // Plan access
  allowedPlans: string[];

  // Caps
  maxUsdPerRequest?: number;
  maxTokensPerRequest?: number;
  maxImagesPerRequest?: number;
  maxToolCallsPerRequest?: number;
  maxExecutionSeconds?: number;
}

export interface PlanPolicyOverride {
  multiplierOverride?: number;
  bufferOverride?: number;
}

export interface PolicyCapInput {
  tokens?: number;
  images?: number;
  toolCalls?: number;
  executionSeconds?: number;
  estimatedCostUsd?: number;
}

export interface CostBreakdownUsd {
  tokenCostUsd?: number;
  imageCostUsd?: number;
  toolCostUsd?: number;
  executionCostUsd?: number;
}

export interface BillingComputation {
  creditsCharged: number;
  multiplierApplied: number;
  bufferApplied: number;
  marginDelta: number;
  breakdown: Required<CostBreakdownUsd>;
}

function assertFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a finite number greater than 0`);
  }
}

function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a finite number greater than or equal to 0`);
  }
}

export function calculateCredits(
  providerCostUsd: number,
  config: CreditEngineConfig,
  policy: ModelPolicy
): number {
  assertFiniteNonNegative(providerCostUsd, "providerCostUsd");
  assertFinitePositive(config.internalUnitUsd, "config.internalUnitUsd");
  assertFinitePositive(policy.bufferFactor, "policy.bufferFactor");
  assertFinitePositive(policy.multiplier, "policy.multiplier");

  const rawCredits = providerCostUsd / config.internalUnitUsd;
  const buffered = rawCredits * policy.bufferFactor;
  const tuned = buffered * policy.multiplier;
  return Math.max(1, Math.ceil(tuned));
}

export function resolveEffectivePolicy(
  modelPolicy: ModelPolicy,
  overrides?: PlanPolicyOverride,
): ModelPolicy {
  const multiplier =
    typeof overrides?.multiplierOverride === "number" && overrides.multiplierOverride > 0
      ? overrides.multiplierOverride
      : modelPolicy.multiplier;
  const bufferFactor =
    typeof overrides?.bufferOverride === "number" && overrides.bufferOverride > 0
      ? overrides.bufferOverride
      : modelPolicy.bufferFactor;

  return {
    ...modelPolicy,
    multiplier,
    bufferFactor,
  };
}

export function validatePolicyCaps(
  policy: ModelPolicy,
  input: PolicyCapInput,
): string | null {
  if (
    typeof policy.maxTokensPerRequest === "number" &&
    typeof input.tokens === "number" &&
    input.tokens > policy.maxTokensPerRequest
  ) {
    return "max_tokens_per_request_exceeded";
  }

  if (
    typeof policy.maxImagesPerRequest === "number" &&
    typeof input.images === "number" &&
    input.images > policy.maxImagesPerRequest
  ) {
    return "max_images_per_request_exceeded";
  }

  if (
    typeof policy.maxToolCallsPerRequest === "number" &&
    typeof input.toolCalls === "number" &&
    input.toolCalls > policy.maxToolCallsPerRequest
  ) {
    return "max_tool_calls_per_request_exceeded";
  }

  if (
    typeof policy.maxExecutionSeconds === "number" &&
    typeof input.executionSeconds === "number" &&
    input.executionSeconds > policy.maxExecutionSeconds
  ) {
    return "max_execution_seconds_exceeded";
  }

  if (
    typeof policy.maxUsdPerRequest === "number" &&
    typeof input.estimatedCostUsd === "number" &&
    input.estimatedCostUsd > policy.maxUsdPerRequest
  ) {
    return "max_usd_per_request_exceeded";
  }

  return null;
}

export function buildBillingComputation(
  providerCostUsd: number,
  config: CreditEngineConfig,
  policy: ModelPolicy,
  breakdown: CostBreakdownUsd = {},
): BillingComputation {
  const creditsCharged = calculateCredits(providerCostUsd, config, policy);
  const normalizedBreakdown = {
    tokenCostUsd: Math.max(0, breakdown.tokenCostUsd ?? 0),
    imageCostUsd: Math.max(0, breakdown.imageCostUsd ?? 0),
    toolCostUsd: Math.max(0, breakdown.toolCostUsd ?? 0),
    executionCostUsd: Math.max(0, breakdown.executionCostUsd ?? 0),
  };

  const breakdownTotal =
    normalizedBreakdown.tokenCostUsd +
    normalizedBreakdown.imageCostUsd +
    normalizedBreakdown.toolCostUsd +
    normalizedBreakdown.executionCostUsd;

  if (breakdownTotal === 0) {
    normalizedBreakdown.tokenCostUsd = Math.max(0, providerCostUsd);
  }

  return {
    creditsCharged,
    multiplierApplied: policy.multiplier,
    bufferApplied: policy.bufferFactor,
    marginDelta: creditsCharged * config.internalUnitUsd - providerCostUsd,
    breakdown: normalizedBreakdown,
  };
}
