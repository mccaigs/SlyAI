/**
 * AI Module - Plan-Aware Model Routing & Execution
 * 
 * This module provides the core infrastructure for:
 * - Central AI execution (the ONLY way to call models)
 * - Plan-based model selection with priority routing
 * - Cost estimation and enforcement
 * - Usage tracking and monthly caps
 * 
 * CRITICAL: All AI execution MUST go through executeAiTask() or executeAiTaskStream().
 * Direct model calls are PROHIBITED.
 * 
 * SECURITY: All exports are server-side only. Never import from client components.
 */

// ===== CENTRAL EXECUTION LAYER (PRIMARY API) =====
// This is the ONLY way to execute AI models
export {
    executeAiTask,
    executeAiTaskStream,
    executeAiTaskStructured,
    AiExecutionError,
    getErrorMessage,
    type TaskType,
    type AiErrorCode,
    type ExecuteAiTaskRequest,
    type ExecuteAiTaskResult,
    type ExecuteAiTaskStreamResult,
    type ExecuteAiTaskStructuredRequest,
    type ExecuteAiTaskStructuredResult,
} from "./executor";

// Token estimation
export {
    estimateTokens,
    estimateInputTokens,
    estimateOutputTokens,
    estimateTotalTokens,
} from "./tokens";

// ===== INTERNAL MODULES (For advanced use only) =====

// Cost estimation and enforcement
export {
    estimateCostUsd,
    usdToCents,
    enforceTokenLimits,
    enforceMonthlyCap,
    enforceAllLimits,
    shouldResetMonthlyCap,
    type ModelPricing,
    type CostEstimate,
    type TokenLimits,
    type EnforcementResult,
} from "./cost";

// Plan-aware model routing
export {
    routeModelByPlan,
    recordModelUsage,
    getUserUsageStats,
    getPlanModelSummary,
    type TaskRequirements,
    type RoutingRequest,
    type RoutingResult,
} from "./plan-router";

// Provider adapters (internal - do not use directly)
export {
    executeModel,
    executeModelStream,
    executeModelStructured,
    type ExecuteModelOptions,
    type ExecuteModelResult,
    type ExecuteModelStreamResult,
    type ExecuteModelStructuredOptions,
    type ExecuteModelStructuredResult,
    type ModelInfo,
} from "./adapters";

// SDK exports (provider instances)
export {
    openai,
    getModel,
    defaultModel,
} from "./sdk";

// Legacy model definitions (backward compatibility - will be deprecated)
export {
    MODELS,
    canAccessModel,
    getModelsForPlan,
    getDefaultModelForPlan,
    getModelConfig,
    type SubscriptionPlan,
    type ModelConfig,
} from "./models";

// Legacy router exports (backward compatibility - will be deprecated)
export {
    getProviderModel,
    createChatStream,
    createChatResponse,
    SYSTEM_PROMPTS,
    getSystemPrompt,
    type ChatRequest,
    type ChatStreamResult,
    type ChatMode,
} from "./router";

