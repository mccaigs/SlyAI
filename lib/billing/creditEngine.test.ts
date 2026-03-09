import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBillingComputation,
  calculateCredits,
  resolveEffectivePolicy,
  validatePolicyCaps,
  type CreditEngineConfig,
  type ModelPolicy,
} from "./creditEngine";

const config: CreditEngineConfig = {
  internalUnitUsd: 0.01,
};

function makePolicy(overrides: Partial<ModelPolicy> = {}): ModelPolicy {
  return {
    modelId: "anthropic/claude-3.5-sonnet",
    type: "text",
    enabled: true,
    multiplier: 1,
    bufferFactor: 1.2,
    allowedPlans: ["pro", "elite", "ultimate"],
    ...overrides,
  };
}

test("text cost converts to credits with ceil and min 1", () => {
  const policy = makePolicy({ type: "text" });
  assert.equal(calculateCredits(0.015, config, policy), 2);
  assert.equal(calculateCredits(0, config, policy), 1);
});

test("image cost conversion applies buffer and multiplier", () => {
  const policy = makePolicy({
    type: "image",
    multiplier: 4,
    bufferFactor: 1.25,
  });
  // 0.08 / 0.01 = 8 -> *1.25 = 10 -> *4 = 40
  assert.equal(calculateCredits(0.08, config, policy), 40);
});

test("code/tool conversion scenarios produce non-flat credits", () => {
  const codePolicy = makePolicy({ type: "code", multiplier: 3, bufferFactor: 1.1 });
  const toolPolicy = makePolicy({ type: "tool", multiplier: 2, bufferFactor: 1.3 });

  assert.equal(calculateCredits(0.05, config, codePolicy), 17);
  assert.equal(calculateCredits(0.05, config, toolPolicy), 13);
});

test("cap validation respects lower and upper boundaries", () => {
  const policy = makePolicy({
    maxUsdPerRequest: 0.5,
    maxTokensPerRequest: 1000,
    maxImagesPerRequest: 2,
    maxToolCallsPerRequest: 3,
    maxExecutionSeconds: 30,
  });

  assert.equal(
    validatePolicyCaps(policy, {
      estimatedCostUsd: 0.5,
      tokens: 1000,
      images: 2,
      toolCalls: 3,
      executionSeconds: 30,
    }),
    null,
  );

  assert.equal(validatePolicyCaps(policy, { estimatedCostUsd: 0.51 }), "max_usd_per_request_exceeded");
  assert.equal(validatePolicyCaps(policy, { tokens: 1001 }), "max_tokens_per_request_exceeded");
  assert.equal(validatePolicyCaps(policy, { images: 3 }), "max_images_per_request_exceeded");
  assert.equal(validatePolicyCaps(policy, { toolCalls: 4 }), "max_tool_calls_per_request_exceeded");
  assert.equal(validatePolicyCaps(policy, { executionSeconds: 31 }), "max_execution_seconds_exceeded");
});

test("plan override fields replace model defaults when provided", () => {
  const base = makePolicy({ multiplier: 2, bufferFactor: 1.2 });
  const resolved = resolveEffectivePolicy(base, {
    multiplierOverride: 8,
    bufferOverride: 1.4,
  });
  const unresolved = resolveEffectivePolicy(base, {});

  assert.equal(resolved.multiplier, 8);
  assert.equal(resolved.bufferFactor, 1.4);
  assert.equal(unresolved.multiplier, 2);
  assert.equal(unresolved.bufferFactor, 1.2);
});

test("buffer and multiplier directly impact charged credits", () => {
  const base = makePolicy({ multiplier: 1, bufferFactor: 1.1 });
  const aggressive = makePolicy({ multiplier: 6, bufferFactor: 1.5 });

  const baseCredits = calculateCredits(0.02, config, base);
  const aggressiveCredits = calculateCredits(0.02, config, aggressive);

  assert.ok(aggressiveCredits > baseCredits);
});

test("billing computation returns accurate logging fields", () => {
  const policy = makePolicy({
    multiplier: 2,
    bufferFactor: 1.5,
  });

  const computed = buildBillingComputation(0.1, config, policy);
  assert.equal(computed.creditsCharged, 30);
  assert.equal(computed.multiplierApplied, 2);
  assert.equal(computed.bufferApplied, 1.5);
  assert.equal(computed.breakdown.tokenCostUsd, 0.1);
  assert.equal(computed.breakdown.imageCostUsd, 0);
  assert.equal(computed.breakdown.toolCostUsd, 0);
  assert.equal(computed.breakdown.executionCostUsd, 0);
  assert.ok(Math.abs(computed.marginDelta - 0.2) < 1e-9);

  const explicitBreakdown = buildBillingComputation(0.2, config, policy, {
    tokenCostUsd: 0.1,
    imageCostUsd: 0.06,
    toolCostUsd: 0.02,
    executionCostUsd: 0.02,
  });
  assert.equal(explicitBreakdown.breakdown.tokenCostUsd, 0.1);
  assert.equal(explicitBreakdown.breakdown.imageCostUsd, 0.06);
  assert.equal(explicitBreakdown.breakdown.toolCostUsd, 0.02);
  assert.equal(explicitBreakdown.breakdown.executionCostUsd, 0.02);
});
