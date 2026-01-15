/**
 * Model definitions and plan-based access control
 * 
 * Models are assigned to subscription tiers. Higher tiers unlock
 * more capable (and expensive) models.
 */

export type SubscriptionPlan = "free" | "basic" | "pro" | "elite" | "vip" | "max";

export interface ModelConfig {
  id: string;
  name: string;
  provider: "openai" | "openrouter";
  /** The actual model identifier to send to the provider */
  modelId: string;
  /** Maximum context window in tokens */
  contextWindow: number;
  /** Cost per 1M input tokens (USD) - for internal tracking */
  inputCostPer1M?: number;
  /** Cost per 1M output tokens (USD) */
  outputCostPer1M?: number;
  /** Minimum plan required to access this model */
  minPlan: SubscriptionPlan;
  /** Whether this model supports streaming */
  supportsStreaming: boolean;
  /** Whether this is a reasoning/thinking model */
  isReasoningModel?: boolean;
  /** Description shown to users */
  description: string;
}

/**
 * Available models with their configurations
 * 
 * OpenAI models are accessed directly via OpenAI API.
 * OpenRouter models are accessed via OpenRouter API (allows access to Claude, Gemini, etc.)
 */
export const MODELS: Record<string, ModelConfig> = {
  // === OpenAI Direct Models ===
  "gpt-4o-mini": {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai",
    modelId: "gpt-4o-mini",
    contextWindow: 128000,
    inputCostPer1M: 0.15,
    outputCostPer1M: 0.60,
    minPlan: "free",
    supportsStreaming: true,
    description: "Fast and affordable for everyday tasks",
  },
  "gpt-4o": {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "openai",
    modelId: "gpt-4o",
    contextWindow: 128000,
    inputCostPer1M: 2.50,
    outputCostPer1M: 10.00,
    minPlan: "basic",
    supportsStreaming: true,
    description: "Most capable OpenAI model for complex tasks",
  },
  "o1-mini": {
    id: "o1-mini",
    name: "o1 Mini",
    provider: "openai",
    modelId: "o1-mini",
    contextWindow: 128000,
    inputCostPer1M: 3.00,
    outputCostPer1M: 12.00,
    minPlan: "pro",
    supportsStreaming: true,
    isReasoningModel: true,
    description: "Reasoning model for complex problem-solving",
  },
  "o1": {
    id: "o1",
    name: "o1",
    provider: "openai",
    modelId: "o1",
    contextWindow: 200000,
    inputCostPer1M: 15.00,
    outputCostPer1M: 60.00,
    minPlan: "elite",
    supportsStreaming: true,
    isReasoningModel: true,
    description: "Most powerful reasoning model",
  },

  // === OpenRouter Models (Claude, Gemini, DeepSeek, etc.) ===
  "claude-3-5-sonnet": {
    id: "claude-3-5-sonnet",
    name: "Claude 3.5 Sonnet",
    provider: "openrouter",
    modelId: "anthropic/claude-3.5-sonnet",
    contextWindow: 200000,
    inputCostPer1M: 3.00,
    outputCostPer1M: 15.00,
    minPlan: "pro",
    supportsStreaming: true,
    description: "Excellent for writing and analysis",
  },
  "claude-3-5-haiku": {
    id: "claude-3-5-haiku",
    name: "Claude 3.5 Haiku",
    provider: "openrouter",
    modelId: "anthropic/claude-3.5-haiku",
    contextWindow: 200000,
    inputCostPer1M: 0.80,
    outputCostPer1M: 4.00,
    minPlan: "basic",
    supportsStreaming: true,
    description: "Fast Claude model for quick tasks",
  },
  "gemini-2-flash": {
    id: "gemini-2-flash",
    name: "Gemini 2.0 Flash",
    provider: "openrouter",
    modelId: "google/gemini-2.0-flash-001",
    contextWindow: 1000000,
    inputCostPer1M: 0.10,
    outputCostPer1M: 0.40,
    minPlan: "free",
    supportsStreaming: true,
    description: "Google's fast model with huge context",
  },
  "deepseek-chat": {
    id: "deepseek-chat",
    name: "DeepSeek V3",
    provider: "openrouter",
    modelId: "deepseek/deepseek-chat",
    contextWindow: 64000,
    inputCostPer1M: 0.14,
    outputCostPer1M: 0.28,
    minPlan: "free",
    supportsStreaming: true,
    description: "Powerful and cost-effective",
  },
  "deepseek-r1": {
    id: "deepseek-r1",
    name: "DeepSeek R1",
    provider: "openrouter",
    modelId: "deepseek/deepseek-r1",
    contextWindow: 64000,
    inputCostPer1M: 0.55,
    outputCostPer1M: 2.19,
    minPlan: "basic",
    supportsStreaming: true,
    isReasoningModel: true,
    description: "Reasoning model with thinking process",
  },
  "qwen-2.5-coder": {
    id: "qwen-2.5-coder",
    name: "Qwen 2.5 Coder",
    provider: "openrouter",
    modelId: "qwen/qwen-2.5-coder-32b-instruct",
    contextWindow: 32000,
    inputCostPer1M: 0.18,
    outputCostPer1M: 0.18,
    minPlan: "basic",
    supportsStreaming: true,
    description: "Specialised for coding tasks",
  },
};

/** Plan hierarchy for comparison */
const PLAN_HIERARCHY: Record<SubscriptionPlan, number> = {
  free: 0,
  basic: 1,
  pro: 2,
  elite: 3,
  vip: 4,
  max: 5,
};

/**
 * Check if a user's plan can access a specific model
 */
export function canAccessModel(userPlan: SubscriptionPlan, modelId: string): boolean {
  const model = MODELS[modelId];
  if (!model) return false;
  return PLAN_HIERARCHY[userPlan] >= PLAN_HIERARCHY[model.minPlan];
}

/**
 * Get all models available to a specific plan
 */
export function getModelsForPlan(plan: SubscriptionPlan): ModelConfig[] {
  return Object.values(MODELS).filter(
    (model) => PLAN_HIERARCHY[plan] >= PLAN_HIERARCHY[model.minPlan]
  );
}

/**
 * Get the default model for a plan
 */
export function getDefaultModelForPlan(plan: SubscriptionPlan): ModelConfig {
  // Default models by plan tier
  const defaults: Record<SubscriptionPlan, string> = {
    free: "gpt-4o-mini",
    basic: "gpt-4o",
    pro: "gpt-4o",
    elite: "claude-3-5-sonnet",
    vip: "claude-3-5-sonnet",
    max: "o1",
  };
  
  return MODELS[defaults[plan]] ?? MODELS["gpt-4o-mini"];
}

/**
 * Get a model by ID, with fallback
 */
export function getModelConfig(modelId: string): ModelConfig | null {
  return MODELS[modelId] ?? null;
}
