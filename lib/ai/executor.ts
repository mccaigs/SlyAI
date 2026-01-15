/**
 * Central AI Execution Layer
 * 
 * This is the SINGLE entry point for ALL AI model execution.
 * Every AI request MUST pass through this layer.
 * 
 * It enforces:
 * - Plan-based model routing
 * - Pre-execution cost limits
 * - Post-execution usage logging
 * - User-safe error handling
 * 
 * CRITICAL: NO AI MODEL MAY BE CALLED DIRECTLY.
 * All execution flows through executeAiTask().
 */

import type { CoreMessage } from "ai";
import { prisma } from "@/lib/prisma";
import { routeModelByPlan, recordModelUsage, type TaskRequirements } from "./plan-router";
import { estimateCostUsd } from "./cost";
import { estimateTotalTokens, estimateTokens } from "./tokens";
import {
    executeModel,
    executeModelStream,
    executeModelStructured,
    type ExecuteModelResult,
    type ExecuteModelStreamResult
} from "./adapters";
import { getUserAIContext, generateStyleDirective } from "@/lib/onboarding/profile-fetcher";
import { Logger } from "@/lib/observability/logger";
import { recordLatency } from "@/lib/observability/metrics";
import { executeWithCircuitBreaker, shouldAllowRequest } from "@/lib/circuit-breaker";

/**
 * Task types supported by the execution layer.
 * Routing uses these to filter models by capability.
 */
export type TaskType =
    | "chat"
    | "reasoning"
    | "tools"
    | "vision"
    | "structured_output";

/**
 * Error codes for user-safe error handling.
 * These map to user-facing copy in the UI layer.
 */
export type AiErrorCode =
    | "PLAN_LIMIT_REACHED"
    | "MODEL_NOT_AVAILABLE"
    | "UPGRADE_REQUIRED"
    | "PROVIDER_ERROR"
    | "INTERNAL_ERROR";

/**
 * AI execution error with user-safe messaging
 */
export class AiExecutionError extends Error {
    constructor(
        public readonly code: AiErrorCode,
        public readonly userMessage: string,
        public readonly internalMessage?: string
    ) {
        super(userMessage);
        this.name = "AiExecutionError";
    }
}

/**
 * Execution request parameters
 */
export interface ExecuteAiTaskRequest {
    requestId: string;
    userId: string;
    planId: string;
    taskType: TaskType;
    messages: CoreMessage[];
    /** Optional: specific model ID to use (bypasses auto-routing if valid) */
    modelId?: string | null;
    options?: {
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
        stream?: boolean;
        /** Skip loading user's writing profile (for system/admin tasks) */
        skipPersonalisation?: boolean;
    };
}

/**
 * Non-streaming execution result
 */
export interface ExecuteAiTaskResult {
    text: string;
    toolCalls?: unknown[];
    usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costUsd: number;
    };
    metadata: {
        modelId: string;
        modelName: string;
        taskType: TaskType;
        timestamp: Date;
    };
}

/**
 * Streaming execution result
 */
export interface ExecuteAiTaskStreamResult {
    stream: ReadableStream;
    metadata: {
        modelId: string;
        modelName: string;
        taskType: TaskType;
        timestamp: Date;
    };
    /**
     * Get final usage after stream completes.
     * MUST be called to record usage.
     */
    finalizeUsage: () => Promise<{
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costUsd: number;
    }>;
}

/**
 * Map task type to routing requirements
 */
function taskTypeToRequirements(taskType: TaskType): TaskRequirements {
    switch (taskType) {
        case "chat":
            return {};
        case "reasoning":
            return { requiresReasoning: true };
        case "tools":
            return { requiresTools: true };
        case "vision":
            return { requiresVision: true };
        case "structured_output":
            return { requiresJson: true };
        default:
            return {};
    }
}

/**
 * Attempt fallback streaming execution when primary provider fails
 */
async function attemptFallbackStreamExecution(
    routingRequest: {
        planId: string;
        taskType?: string;
        requirements: TaskRequirements;
        estimatedInputTokens: number;
        estimatedOutputTokens: number;
    },
    failedProviderId: string,
    executeOptions: {
        messages: CoreMessage[];
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
    },
    taskType: TaskType,
    logger: Logger
): Promise<{
    streamResult: ExecuteModelStreamResult;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    model: any;
    planModelId: string;
} | null> {
    logger.info("Attempting fallback streaming execution", { failedProviderId });

    // Get all available models for the plan, excluding the failed provider
    const planModels = await prisma.planModel.findMany({
        where: {
            planId: routingRequest.planId,
            aiModel: {
                enabled: true,
                providerId: { not: failedProviderId },
                provider: {
                    isEnabled: true,
                    isKilled: false,
                },
            },
        },
        include: {
            aiModel: {
                include: {
                    provider: {
                        select: {
                            id: true,
                            slug: true,
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: {
            priority: "asc",
        },
    });

    // Try each alternative provider
    for (const planModel of planModels) {
        const model = planModel.aiModel;
        
        // Check if circuit breaker allows this provider
        const allowed = await shouldAllowRequest(model.providerId);
        if (!allowed) {
            logger.info("Skipping provider due to circuit breaker", { providerId: model.providerId });
            continue;
        }

        // Check task requirements
        if (routingRequest.requirements.requiresTools && !model.supportsTools) continue;
        if (routingRequest.requirements.requiresReasoning && !model.supportsReasoning) continue;
        if (routingRequest.requirements.requiresJson && !model.supportsJson) continue;
        if (routingRequest.requirements.requiresVision && !model.supportsVision) continue;

        try {
            const providerSlug = await getProviderSlug(model.providerId);
            logger.info("Trying fallback streaming provider", { providerId: model.providerId, providerSlug });

            const streamResult = await executeWithCircuitBreaker(
                model.providerId,
                async () => {
                    return await executeModelStream(
                        {
                            id: model.id,
                            modelId: model.modelId,
                            providerId: model.providerId,
                            providerSlug,
                            contextLength: model.contextLength,
                            supportsReasoning: taskType === "reasoning",
                        },
                        providerSlug,
                        {
                            messages: executeOptions.messages,
                            systemPrompt: executeOptions.systemPrompt,
                            maxTokens: executeOptions.maxTokens,
                            temperature: executeOptions.temperature,
                            stream: true,
                        }
                    );
                },
                undefined,
                logger
            );

            logger.info("Fallback streaming execution succeeded", {
                providerId: model.providerId,
                modelId: model.id,
            });

            return {
                streamResult,
                model: {
                    id: model.id,
                    modelId: model.modelId,
                    name: model.name,
                    providerId: model.providerId,
                    inputPricePerM: Number(model.inputPricePerM),
                    outputPricePerM: Number(model.outputPricePerM),
                    contextLength: model.contextLength,
                },
                planModelId: planModel.id,
            };
        } catch (error) {
            logger.warn("Fallback streaming provider failed", {
                providerId: model.providerId,
                error: error instanceof Error ? error.message : "Unknown error",
            });
            continue;
        }
    }

    logger.error("All fallback streaming providers exhausted");
    return null;
}

/**
 * Attempt fallback execution when primary provider fails
 */
async function attemptFallbackExecution(
    routingRequest: {
        planId: string;
        taskType?: string;
        requirements: TaskRequirements;
        estimatedInputTokens: number;
        estimatedOutputTokens: number;
    },
    failedProviderId: string,
    executeOptions: {
        messages?: CoreMessage[];
        prompt?: string;
        schema?: unknown;
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
        stream?: boolean;
    },
    taskType: TaskType,
    logger: Logger
): Promise<{
    result: ExecuteModelResult;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    model: any;
    planModelId: string;
} | null> {
    logger.info("Attempting fallback execution", { failedProviderId });

    // Get all available models for the plan, excluding the failed provider
    const planModels = await prisma.planModel.findMany({
        where: {
            planId: routingRequest.planId,
            aiModel: {
                enabled: true,
                providerId: { not: failedProviderId },
                provider: {
                    isEnabled: true,
                    isKilled: false,
                },
            },
        },
        include: {
            aiModel: {
                include: {
                    provider: {
                        select: {
                            id: true,
                            slug: true,
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: {
            priority: "asc",
        },
    });

    // Try each alternative provider
    for (const planModel of planModels) {
        const model = planModel.aiModel;
        
        // Check if circuit breaker allows this provider
        const allowed = await shouldAllowRequest(model.providerId);
        if (!allowed) {
            logger.info("Skipping provider due to circuit breaker", { providerId: model.providerId });
            continue;
        }

        // Check task requirements
        if (routingRequest.requirements.requiresTools && !model.supportsTools) continue;
        if (routingRequest.requirements.requiresReasoning && !model.supportsReasoning) continue;
        if (routingRequest.requirements.requiresJson && !model.supportsJson) continue;
        if (routingRequest.requirements.requiresVision && !model.supportsVision) continue;

        try {
            const providerSlug = await getProviderSlug(model.providerId);
            logger.info("Trying fallback provider", { providerId: model.providerId, providerSlug });

            const result = await executeWithCircuitBreaker(
                model.providerId,
                async () => {
                    return await executeModel(
                        {
                            id: model.id,
                            modelId: model.modelId,
                            providerId: model.providerId,
                            providerSlug,
                            contextLength: model.contextLength,
                            supportsReasoning: taskType === "reasoning",
                        },
                        providerSlug,
                        {
                            messages: executeOptions.messages!,
                            systemPrompt: executeOptions.systemPrompt,
                            maxTokens: executeOptions.maxTokens,
                            temperature: executeOptions.temperature,
                            stream: false,
                        }
                    );
                },
                undefined,
                logger
            );

            logger.info("Fallback execution succeeded", {
                providerId: model.providerId,
                modelId: model.id,
            });

            return {
                result,
                model: {
                    id: model.id,
                    modelId: model.modelId,
                    name: model.name,
                    providerId: model.providerId,
                    inputPricePerM: Number(model.inputPricePerM),
                    outputPricePerM: Number(model.outputPricePerM),
                    contextLength: model.contextLength,
                },
                planModelId: planModel.id,
            };
        } catch (error) {
            logger.warn("Fallback provider failed", {
                providerId: model.providerId,
                error: error instanceof Error ? error.message : "Unknown error",
            });
            continue;
        }
    }

    logger.error("All fallback providers exhausted");
    return null;
}

/**
 * Get provider slug for a model
 */
async function getProviderSlug(providerId: string): Promise<string> {
    const provider = await prisma.apiProvider.findUnique({
        where: { id: providerId },
        select: { slug: true },
    });

    if (!provider) {
        throw new AiExecutionError(
            "MODEL_NOT_AVAILABLE",
            "The AI service is temporarily unavailable. Please try again.",
            `Provider ${providerId} not found`
        );
    }

    return provider.slug;
}

/**
 * Execute an AI task (non-streaming).
 * 
 * This is the MAIN entry point for non-streaming AI execution.
 * It handles the complete flow:
 * 1. Token estimation
 * 2. Model routing
 * 3. Limit enforcement
 * 4. Execution
 * 5. Usage recording
 * 
 * @throws AiExecutionError for all user-facing errors
 */
export async function executeAiTask(
    request: ExecuteAiTaskRequest
): Promise<ExecuteAiTaskResult> {
    const { requestId, userId, planId, taskType, messages, options = {} } = request;
    const timestamp = new Date();
    const startTime = Date.now();

    // Initialize logger with request context
    const logger = new Logger({
        requestId,
        userId,
        route: "ai-execution",
        method: "executeAiTask",
    });

    logger.info("AI execution started", {
        taskType,
        planId,
        messageCount: messages.length,
    });

    // Step 0: Load user's AI context for personalisation (unless skipped)
    let personalisedSystemPrompt = options.systemPrompt || "";
    if (!options.skipPersonalisation) {
        try {
            const userContext = await getUserAIContext(userId);
            if (userContext) {
                const styleDirective = generateStyleDirective(userContext);
                if (styleDirective) {
                    personalisedSystemPrompt = personalisedSystemPrompt + styleDirective;
                }
            }
        } catch (err) {
            // Log but don't fail - personalisation is enhancement, not critical
            console.warn("Failed to load user AI context:", err);
        }
    }

    // Step 1: Estimate tokens
    const tokenEstimate = estimateTotalTokens(messages, taskType, options.maxTokens);

    // Step 2: Route to best model for plan
    const routingResult = await routeModelByPlan({
        planId,
        taskType,
        requirements: taskTypeToRequirements(taskType),
        estimatedInputTokens: tokenEstimate.estimatedInputTokens,
        estimatedOutputTokens: tokenEstimate.estimatedOutputTokens,
    });

    if (!routingResult.success) {
        const error = routingResult.error!;

        // Map routing errors to user-safe codes
        let code: AiErrorCode = "MODEL_NOT_AVAILABLE";
        if (error.code === "NO_MODELS_AVAILABLE") {
            code = "UPGRADE_REQUIRED";
        } else if (error.code === "NO_QUALIFYING_MODEL") {
            code = "PLAN_LIMIT_REACHED";
        }

        logger.error("Model routing failed", undefined, {
            errorCode: error.code,
            reason: error.reason,
        });

        throw new AiExecutionError(code, error.userMessage, error.reason);
    }

    logger.info("Model routed", {
        modelId: routingResult.model!.id,
        modelName: routingResult.model!.name,
        providerId: routingResult.model!.providerId,
    });

    const model = routingResult.model!;
    const planModelId = routingResult.planModelId!;

    // Step 3: Get provider slug
    const providerSlug = await getProviderSlug(model.providerId);

    // Step 4: Execute model with circuit breaker protection
    let result: ExecuteModelResult;
    try {
        logger.info("Executing model", { provider: providerSlug, modelId: model.modelId });
        
        // Execute with circuit breaker
        result = await executeWithCircuitBreaker(
            model.providerId,
            async () => {
                return await executeModel(
                    {
                        id: model.id,
                        modelId: model.modelId,
                        providerId: model.providerId,
                        providerSlug,
                        contextLength: model.contextLength,
                        supportsReasoning: taskType === "reasoning",
                    },
                    providerSlug,
                    {
                        messages,
                        systemPrompt: personalisedSystemPrompt || undefined,
                        maxTokens: options.maxTokens,
                        temperature: options.temperature,
                        stream: false,
                    }
                );
            },
            undefined,
            logger
        );

        logger.info("Model execution completed", {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
        });
    } catch (error) {
        logger.error("Model execution error", error instanceof Error ? error : undefined, {
            provider: providerSlug,
            modelId: model.modelId,
        });

        // Check if circuit breaker is open - try fallback
        const isCircuitOpen = error instanceof Error && error.message.includes("Circuit breaker is open");
        if (isCircuitOpen) {
            logger.warn("Circuit breaker open, attempting fallback", { providerId: model.providerId });
            
            // Try to find an alternative model
            const fallbackResult = await attemptFallbackExecution(
                { planId, taskType, requirements: taskTypeToRequirements(taskType), estimatedInputTokens: tokenEstimate.estimatedInputTokens, estimatedOutputTokens: tokenEstimate.estimatedOutputTokens },
                model.providerId,
                { messages, systemPrompt: personalisedSystemPrompt || undefined, maxTokens: options.maxTokens, temperature: options.temperature, stream: false },
                taskType,
                logger
            );

            if (fallbackResult) {
                result = fallbackResult.result;
                // Update model reference for usage recording
                Object.assign(model, fallbackResult.model);
                Object.assign({ planModelId }, { planModelId: fallbackResult.planModelId });
            } else {
                throw new AiExecutionError(
                    "PROVIDER_ERROR",
                    "The AI service is temporarily unavailable. Please try again in a few moments.",
                    "All providers unavailable due to circuit breaker"
                );
            }
        } else {
            throw new AiExecutionError(
                "PROVIDER_ERROR",
                "An error occurred while processing your request. Please try again.",
                error instanceof Error ? error.message : "Unknown execution error"
            );
        }
    }

    // Step 5: Calculate actual cost
    const actualCost = estimateCostUsd(
        { inputPricePerM: model.inputPricePerM, outputPricePerM: model.outputPricePerM },
        result.usage.inputTokens,
        result.usage.outputTokens
    );

    // Step 6: Record usage (fire-and-forget, but log errors)
    recordModelUsage({
        userId,
        planId,
        planModelId,
        aiModelId: model.id,
        modelId: model.modelId,
        type: taskType,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        costUsd: actualCost.totalCostUsd,
    }).catch(err => logger.error("Failed to record usage", err instanceof Error ? err : undefined));

    // Step 7: Record latency metrics
    const durationMs = Date.now() - startTime;
    recordLatency({
        route: "ai-execution",
        method: taskType,
        durationMs,
        userId,
    });

    logger.info("AI execution completed", {
        durationMs,
        costUsd: Number(actualCost.totalCostUsd),
        totalTokens: result.usage.totalTokens,
    });

    return {
        text: result.text,
        toolCalls: result.toolCalls,
        usage: {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            totalTokens: result.usage.totalTokens,
            costUsd: Number(actualCost.totalCostUsd),
        },
        metadata: {
            modelId: model.id,
            modelName: model.name,
            taskType,
            timestamp,
        },
    };
}

/**
 * Execute an AI task with streaming.
 * 
 * This is the MAIN entry point for streaming AI execution.
 * CRITICAL: The caller MUST call finalizeUsage() after the stream completes
 * to record the actual usage.
 * 
 * @throws AiExecutionError for all user-facing errors
 */
export async function executeAiTaskStream(
    request: ExecuteAiTaskRequest
): Promise<ExecuteAiTaskStreamResult> {
    const { requestId, userId, planId, taskType, messages, modelId, options = {} } = request;
    const timestamp = new Date();
    const startTime = Date.now();

    // Initialize logger with request context
    const logger = new Logger({
        requestId,
        userId,
        route: "ai-execution-stream",
        method: "executeAiTaskStream",
    });

    logger.info("AI streaming execution started", {
        taskType,
        planId,
        messageCount: messages.length,
    });

    // Step 0: Load user's AI context for personalisation (unless skipped)
    let personalisedSystemPrompt = options.systemPrompt || "";
    if (!options.skipPersonalisation) {
        try {
            const userContext = await getUserAIContext(userId);
            if (userContext) {
                const styleDirective = generateStyleDirective(userContext);
                if (styleDirective) {
                    personalisedSystemPrompt = personalisedSystemPrompt + styleDirective;
                }
            }
        } catch (err) {
            console.warn("Failed to load user AI context:", err);
        }
    }

    // Step 1: Estimate tokens
    const tokenEstimate = estimateTotalTokens(messages, taskType, options.maxTokens);

    // Step 2: Route to best model for plan (or use specific model if provided)
    const routingResult = await routeModelByPlan({
        planId,
        taskType,
        requirements: taskTypeToRequirements(taskType),
        estimatedInputTokens: tokenEstimate.estimatedInputTokens,
        estimatedOutputTokens: tokenEstimate.estimatedOutputTokens,
        specificModelId: modelId,
    });

    if (!routingResult.success) {
        const error = routingResult.error!;

        let code: AiErrorCode = "MODEL_NOT_AVAILABLE";
        if (error.code === "NO_MODELS_AVAILABLE") {
            code = "UPGRADE_REQUIRED";
        } else if (error.code === "NO_QUALIFYING_MODEL") {
            code = "PLAN_LIMIT_REACHED";
        }

        logger.error("Model routing failed", undefined, {
            errorCode: error.code,
            reason: error.reason,
        });

        throw new AiExecutionError(code, error.userMessage, error.reason);
    }

    logger.info("Model routed", {
        modelId: routingResult.model!.id,
        modelName: routingResult.model!.name,
        providerId: routingResult.model!.providerId,
    });

    const model = routingResult.model!;
    const planModelId = routingResult.planModelId!;

    // Step 3: Get provider slug
    const providerSlug = await getProviderSlug(model.providerId);

    // Step 4: Execute streaming model with circuit breaker protection
    let streamResult: ExecuteModelStreamResult;
    let actualModel = model;
    let actualPlanModelId = planModelId;
    
    try {
        logger.info("Executing streaming model", { provider: providerSlug, modelId: model.modelId });
        
        // Execute with circuit breaker
        streamResult = await executeWithCircuitBreaker(
            model.providerId,
            async () => {
                return await executeModelStream(
                    {
                        id: model.id,
                        modelId: model.modelId,
                        providerId: model.providerId,
                        providerSlug,
                        contextLength: model.contextLength,
                        supportsReasoning: taskType === "reasoning",
                    },
                    providerSlug,
                    {
                        messages,
                        systemPrompt: personalisedSystemPrompt || undefined,
                        maxTokens: options.maxTokens,
                        temperature: options.temperature,
                        stream: true,
                    }
                );
            },
            undefined,
            logger
        );

        logger.info("Streaming model execution initiated");
    } catch (error) {
        logger.error("Stream execution error", error instanceof Error ? error : undefined, {
            provider: providerSlug,
            modelId: model.modelId,
        });

        // Check if circuit breaker is open - try fallback
        const isCircuitOpen = error instanceof Error && error.message.includes("Circuit breaker is open");
        if (isCircuitOpen) {
            logger.warn("Circuit breaker open for streaming, attempting fallback", { providerId: model.providerId });
            
            // For streaming, we need to find an alternative and execute it
            const fallbackResult = await attemptFallbackStreamExecution(
                { planId, taskType, requirements: taskTypeToRequirements(taskType), estimatedInputTokens: tokenEstimate.estimatedInputTokens, estimatedOutputTokens: tokenEstimate.estimatedOutputTokens },
                model.providerId,
                { messages, systemPrompt: personalisedSystemPrompt || undefined, maxTokens: options.maxTokens, temperature: options.temperature },
                taskType,
                logger
            );

            if (fallbackResult) {
                streamResult = fallbackResult.streamResult;
                actualModel = fallbackResult.model;
                actualPlanModelId = fallbackResult.planModelId;
            } else {
                throw new AiExecutionError(
                    "PROVIDER_ERROR",
                    "The AI service is temporarily unavailable. Please try again in a few moments.",
                    "All providers unavailable due to circuit breaker"
                );
            }
        } else {
            throw new AiExecutionError(
                "PROVIDER_ERROR",
                "An error occurred while processing your request. Please try again.",
                error instanceof Error ? error.message : "Unknown stream error"
            );
        }
    }

    // Step 5: Return stream with finalization callback
    return {
        stream: streamResult.stream,
        metadata: {
            modelId: actualModel.id,
            modelName: actualModel.name,
            taskType,
            timestamp,
        },
        finalizeUsage: async () => {
            // Get actual usage from stream completion
            const usage = await streamResult.getUsage();

            // Calculate actual cost using the actual model that was used
            const actualCost = estimateCostUsd(
                { inputPricePerM: actualModel.inputPricePerM, outputPricePerM: actualModel.outputPricePerM },
                usage.inputTokens,
                usage.outputTokens
            );

            // Record usage with the actual model that was used
            await recordModelUsage({
                userId,
                planId,
                planModelId: actualPlanModelId,
                aiModelId: actualModel.id,
                modelId: actualModel.modelId,
                type: taskType,
                inputTokens: usage.inputTokens,
                outputTokens: usage.outputTokens,
                costUsd: actualCost.totalCostUsd,
            });

            // Record latency metrics
            const durationMs = Date.now() - startTime;
            recordLatency({
                route: "ai-execution-stream",
                method: taskType,
                durationMs,
                userId,
            });

            logger.info("AI streaming execution completed", {
                durationMs,
                costUsd: Number(actualCost.totalCostUsd),
                totalTokens: usage.totalTokens,
                inputTokens: usage.inputTokens,
                outputTokens: usage.outputTokens,
                modelUsed: actualModel.id,
                wasFallback: actualModel.id !== model.id,
            });

            return {
                inputTokens: usage.inputTokens,
                outputTokens: usage.outputTokens,
                totalTokens: usage.totalTokens,
                costUsd: Number(actualCost.totalCostUsd),
            };
        },
    };
}

/**
 * Get user-safe error message for an error code.
 */
export function getErrorMessage(code: AiErrorCode): string {
    switch (code) {
        case "PLAN_LIMIT_REACHED":
            return "You've reached your plan's AI usage limit for this month.";
        case "MODEL_NOT_AVAILABLE":
            return "The AI service is temporarily unavailable. Please try again.";
        case "UPGRADE_REQUIRED":
            return "This feature requires a higher-tier plan.";
        case "PROVIDER_ERROR":
            return "An error occurred while processing your request. Please try again.";
        case "INTERNAL_ERROR":
        default:
            return "An unexpected error occurred. Please try again.";
    }
}

/**
 * Structured output execution request
 */
export interface ExecuteAiTaskStructuredRequest<T> {
    requestId: string;
    userId: string;
    planId: string;
    prompt: string;
    schema: T;
    options?: {
        systemPrompt?: string;
        maxTokens?: number;
        temperature?: number;
    };
}

/**
 * Structured output execution result
 */
export interface ExecuteAiTaskStructuredResult<T> {
    object: T;
    usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costUsd: number;
    };
    metadata: {
        modelId: string;
        modelName: string;
        timestamp: Date;
    };
}

/**
 * Execute an AI task for structured output (JSON/Object generation).
 * 
 * This is the entry point for all structured output tasks like generating
 * study plans, essay outlines, etc.
 * 
 * @throws AiExecutionError for all user-facing errors
 */
export async function executeAiTaskStructured<T>(
    request: ExecuteAiTaskStructuredRequest<T>
): Promise<ExecuteAiTaskStructuredResult<T>> {
    const { requestId, userId, planId, prompt, schema, options = {} } = request;
    const timestamp = new Date();
    const startTime = Date.now();
    const taskType: TaskType = "structured_output";

    // Initialize logger with request context
    const logger = new Logger({
        requestId,
        userId,
        route: "ai-execution-structured",
        method: "executeAiTaskStructured",
    });

    logger.info("AI structured execution started", {
        taskType,
        planId,
        promptLength: prompt.length,
    });

    // Step 1: Estimate tokens (prompt-based)
    const estimatedInputTokens = estimateTokens(prompt) +
        (options.systemPrompt ? estimateTokens(options.systemPrompt) : 0);
    const estimatedOutputTokens = 2000; // Conservative estimate for structured output

    // Step 2: Route to best model for plan
    const routingResult = await routeModelByPlan({
        planId,
        taskType,
        requirements: { requiresJson: true },
        estimatedInputTokens,
        estimatedOutputTokens,
    });

    if (!routingResult.success) {
        const error = routingResult.error!;

        let code: AiErrorCode = "MODEL_NOT_AVAILABLE";
        if (error.code === "NO_MODELS_AVAILABLE") {
            code = "UPGRADE_REQUIRED";
        } else if (error.code === "NO_QUALIFYING_MODEL") {
            code = "PLAN_LIMIT_REACHED";
        }

        logger.error("Model routing failed", undefined, {
            errorCode: error.code,
            reason: error.reason,
        });

        throw new AiExecutionError(code, error.userMessage, error.reason);
    }

    logger.info("Model routed", {
        modelId: routingResult.model!.id,
        modelName: routingResult.model!.name,
        providerId: routingResult.model!.providerId,
    });

    const model = routingResult.model!;
    const planModelId = routingResult.planModelId!;

    // Step 3: Get provider slug
    const providerSlug = await getProviderSlug(model.providerId);

    // Step 4: Execute structured output model with circuit breaker protection
    let result;
    try {
        logger.info("Executing structured output model", { provider: providerSlug, modelId: model.modelId });
        
        // Execute with circuit breaker
        result = await executeWithCircuitBreaker(
            model.providerId,
            async () => {
                return await executeModelStructured(
                    {
                        id: model.id,
                        modelId: model.modelId,
                        providerId: model.providerId,
                        providerSlug,
                        contextLength: model.contextLength,
                        supportsReasoning: false,
                    },
                    providerSlug,
                    {
                        prompt,
                        systemPrompt: options.systemPrompt,
                        schema,
                        maxTokens: options.maxTokens,
                        temperature: options.temperature,
                    }
                );
            },
            undefined,
            logger
        );

        logger.info("Structured output execution completed", {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
        });
    } catch (error) {
        logger.error("Structured output execution error", error instanceof Error ? error : undefined, {
            provider: providerSlug,
            modelId: model.modelId,
        });

        // Circuit breaker fallback not implemented for structured output yet
        // as it requires schema compatibility checks
        throw new AiExecutionError(
            "PROVIDER_ERROR",
            "An error occurred while processing your request. Please try again.",
            error instanceof Error ? error.message : "Unknown structured output error"
        );
    }

    // Step 5: Calculate actual cost
    const actualCost = estimateCostUsd(
        { inputPricePerM: model.inputPricePerM, outputPricePerM: model.outputPricePerM },
        result.usage.inputTokens,
        result.usage.outputTokens
    );

    // Step 6: Record usage
    recordModelUsage({
        userId,
        planId,
        planModelId,
        aiModelId: model.id,
        modelId: model.modelId,
        type: taskType,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        costUsd: actualCost.totalCostUsd,
    }).catch(err => logger.error("Failed to record usage", err instanceof Error ? err : undefined));

    // Step 7: Record latency metrics
    const durationMs = Date.now() - startTime;
    recordLatency({
        route: "ai-execution-structured",
        method: taskType,
        durationMs,
        userId,
    });

    logger.info("AI structured execution completed", {
        durationMs,
        costUsd: Number(actualCost.totalCostUsd),
        totalTokens: result.usage.totalTokens,
    });

    return {
        object: result.object,
        usage: {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            totalTokens: result.usage.totalTokens,
            costUsd: Number(actualCost.totalCostUsd),
        },
        metadata: {
            modelId: model.id,
            modelName: model.name,
            timestamp,
        },
    };
}

