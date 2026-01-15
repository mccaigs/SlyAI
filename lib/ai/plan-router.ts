/**
 * Plan-Aware AI Model Routing Engine
 * 
 * Server-side only module for intelligent model selection based on:
 * - Plan permissions
 * - Task requirements (tools, vision, reasoning, etc.)
 * - Cost constraints
 * - Token limits
 * 
 * This is the single source of truth for "which model should handle this request".
 */

import { prisma } from "@/lib/prisma";
import { Decimal } from "@prisma/client/runtime/library";
import { generateId } from "@/lib/id-utils";
import {
    estimateCostUsd,
    enforceAllLimits,
    shouldResetMonthlyCap,
    type CostEstimate,
} from "./cost";

/**
 * Task type requirements
 */
export interface TaskRequirements {
    requiresTools?: boolean;
    requiresReasoning?: boolean;
    requiresJson?: boolean;
    requiresVision?: boolean;
    minContextLength?: number;
}

/**
 * Routing request parameters
 */
export interface RoutingRequest {
    planId: string;
    taskType?: string;
    requirements?: TaskRequirements;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    /** Optional: specific model ID to use (bypasses auto-routing if valid) */
    specificModelId?: string | null;
}

/**
 * Routing result
 */
export interface RoutingResult {
    success: boolean;
    model?: {
        id: string;
        modelId: string;
        name: string;
        providerId: string;
        inputPricePerM: number;
        outputPricePerM: number;
        contextLength: number;
    };
    estimatedCost?: CostEstimate;
    planModelId?: string;  // For tracking and cap updates
    error?: {
        code: string;
        reason: string;
        userMessage: string;
    };
}

/**
 * Route a request to the optimal AI model based on plan, requirements, and cost.
 * 
 * Routing rules (strict order):
 * 1. Only consider models that are enabled
 * 2. Only consider models mapped to the user's plan
 * 3. Sort by priority (lower = higher priority)
 * 4. Filter by task requirements
 * 5. Filter by token limits
 * 6. Filter by monthly cost cap
 * 7. Select the first (highest priority) qualifying model
 * 
 * @param request - Routing request parameters
 * @returns Routing result with selected model or error
 */
export async function routeModelByPlan(request: RoutingRequest): Promise<RoutingResult> {
    const {
        planId,
        requirements = {},
        estimatedInputTokens,
        estimatedOutputTokens,
        specificModelId
    } = request;

    const totalTokens = estimatedInputTokens + estimatedOutputTokens;

    try {
        // If a specific model is requested, try to use it directly
        if (specificModelId) {
            const specificPlanModel = await prisma.planModel.findFirst({
                where: {
                    planId,
                    aiModelId: specificModelId,
                    aiModel: {
                        enabled: true,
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
            });

            if (specificPlanModel) {
                const model = specificPlanModel.aiModel;
                
                // Check monthly cap for the specific model
                if (shouldResetMonthlyCap(specificPlanModel.lastCapReset)) {
                    await prisma.planModel.update({
                        where: { id: specificPlanModel.id },
                        data: {
                            currentMonthUsd: 0,
                            lastCapReset: new Date(),
                        },
                    });
                    specificPlanModel.currentMonthUsd = new Decimal(0);
                }

                const enforcement = enforceAllLimits(
                    {
                        maxTokens: specificPlanModel.maxTokens,
                        monthlyCapUsd: specificPlanModel.monthlyCapUsd,
                        currentMonthUsd: specificPlanModel.currentMonthUsd,
                    },
                    {
                        inputPricePerM: model.inputPricePerM,
                        outputPricePerM: model.outputPricePerM,
                    },
                    estimatedInputTokens,
                    estimatedOutputTokens
                );

                if (enforcement.allowed) {
                    return {
                        success: true,
                        model: {
                            id: model.id,
                            modelId: model.modelId,
                            name: model.name,
                            providerId: model.providerId,
                            inputPricePerM: Number(model.inputPricePerM),
                            outputPricePerM: Number(model.outputPricePerM),
                            contextLength: model.contextLength,
                        },
                        estimatedCost: enforcement.estimatedCost,
                        planModelId: specificPlanModel.id,
                    };
                }
                // If specific model exceeds limits, fall through to normal routing
            }
            // If specific model not found/valid, fall through to normal routing
        }

        // Fetch all plan-model mappings with their models
        // Only get enabled models from enabled providers
        const planModels = await prisma.planModel.findMany({
            where: {
                planId,
                aiModel: {
                    enabled: true,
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
                priority: "asc", // Lower priority value = higher priority
            },
        });

        if (planModels.length === 0) {
            return {
                success: false,
                error: {
                    code: "NO_MODELS_AVAILABLE",
                    reason: "No enabled models are mapped to this plan",
                    userMessage: "This feature requires a higher-tier plan.",
                },
            };
        }

        // Check and reset monthly caps if needed
        for (const pm of planModels) {
            if (shouldResetMonthlyCap(pm.lastCapReset)) {
                await prisma.planModel.update({
                    where: { id: pm.id },
                    data: {
                        currentMonthUsd: 0,
                        lastCapReset: new Date(),
                    },
                });
                pm.currentMonthUsd = new Decimal(0);
            }
        }

        // Filter and score models
        for (const planModel of planModels) {
            const model = planModel.aiModel;

            // Check task requirements
            if (requirements.requiresTools && !model.supportsTools) {
                continue;
            }
            if (requirements.requiresReasoning && !model.supportsReasoning) {
                continue;
            }
            if (requirements.requiresJson && !model.supportsJson) {
                continue;
            }
            if (requirements.requiresVision && !model.supportsVision) {
                continue;
            }
            if (requirements.minContextLength && model.contextLength < requirements.minContextLength) {
                continue;
            }

            // Check token limits
            if (planModel.maxTokens && totalTokens > planModel.maxTokens) {
                continue;
            }

            // Check monthly cap
            const enforcement = enforceAllLimits(
                {
                    maxTokens: planModel.maxTokens,
                    monthlyCapUsd: planModel.monthlyCapUsd,
                    currentMonthUsd: planModel.currentMonthUsd,
                },
                {
                    inputPricePerM: model.inputPricePerM,
                    outputPricePerM: model.outputPricePerM,
                },
                estimatedInputTokens,
                estimatedOutputTokens
            );

            if (!enforcement.allowed) {
                // This model would exceed limits, try next
                continue;
            }

            // This model qualifies — return it
            return {
                success: true,
                model: {
                    id: model.id,
                    modelId: model.modelId,
                    name: model.name,
                    providerId: model.providerId,
                    inputPricePerM: Number(model.inputPricePerM),
                    outputPricePerM: Number(model.outputPricePerM),
                    contextLength: model.contextLength,
                },
                estimatedCost: enforcement.estimatedCost,
                planModelId: planModel.id,
            };
        }

        // No qualifying model found
        return {
            success: false,
            error: {
                code: "NO_QUALIFYING_MODEL",
                reason: "All available models exceed limits or don't meet requirements",
                userMessage: "You've reached your plan's AI usage limit. Please try again later or upgrade your plan.",
            },
        };

    } catch (error) {
        console.error("Model routing error:", error);
        return {
            success: false,
            error: {
                code: "ROUTING_ERROR",
                reason: error instanceof Error ? error.message : "Unknown routing error",
                userMessage: "An error occurred while processing your request. Please try again.",
            },
        };
    }
}

/**
 * Record usage after a successful model call.
 * Updates both the usage log and the plan-model monthly cap.
 * 
 * @param params - Usage recording parameters
 */
export async function recordModelUsage(params: {
    userId: string;
    sessionId?: string;
    planId: string;
    planModelId: string;
    aiModelId: string;
    modelId: string;
    type: string;
    inputTokens: number;
    outputTokens: number;
    costUsd: Decimal;
}): Promise<void> {
    const {
        userId,
        sessionId,
        planId,
        planModelId,
        aiModelId,
        modelId,
        type,
        inputTokens,
        outputTokens,
        costUsd,
    } = params;

    // Use transaction to ensure atomicity
    await prisma.$transaction([
        // Create usage log entry
        prisma.usageLog.create({
            data: {
                id: generateId(),
                userId,
                sessionId,
                planId,
                aiModelId,
                modelId,
                type,
                inputTokens,
                outputTokens,
                costCents: Math.ceil(Number(costUsd.mul(100))),
                costUsd,
            },
        }),

        // Update plan-model monthly spend
        prisma.planModel.update({
            where: { id: planModelId },
            data: {
                currentMonthUsd: {
                    increment: costUsd,
                },
            },
        }),
    ]);
}

/**
 * Get usage statistics for a user.
 * 
 * @param userId - User ID to get stats for
 * @param period - Time period ('day', 'week', 'month')
 */
export async function getUserUsageStats(
    userId: string,
    period: "day" | "week" | "month" = "month"
): Promise<{
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number;
}> {
    const now = new Date();
    let startDate: Date;

    switch (period) {
        case "day":
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            break;
        case "week":
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
        case "month":
        default:
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            break;
    }

    const logs = await prisma.usageLog.findMany({
        where: {
            userId,
            createdAt: {
                gte: startDate,
            },
        },
        select: {
            inputTokens: true,
            outputTokens: true,
            costUsd: true,
        },
    });

    return {
        totalRequests: logs.length,
        totalInputTokens: logs.reduce((sum, l) => sum + l.inputTokens, 0),
        totalOutputTokens: logs.reduce((sum, l) => sum + l.outputTokens, 0),
        totalCostUsd: logs.reduce((sum, l) => sum + Number(l.costUsd), 0),
    };
}

/**
 * Get available models summary for a plan (for UI display, not routing).
 * SECURITY: Never expose pricing or model IDs to regular users.
 * 
 * @param planId - Plan ID
 */
export async function getPlanModelSummary(
    planId: string
): Promise<{
    count: number;
    hasAdvancedModels: boolean;
    hasVision: boolean;
    hasReasoning: boolean;
}> {
    const planModels = await prisma.planModel.findMany({
        where: {
            planId,
            aiModel: {
                enabled: true,
            },
        },
        include: {
            aiModel: {
                select: {
                    supportsVision: true,
                    supportsReasoning: true,
                    supportsTools: true,
                },
            },
        },
    });

    return {
        count: planModels.length,
        hasAdvancedModels: planModels.some(pm => pm.aiModel.supportsTools),
        hasVision: planModels.some(pm => pm.aiModel.supportsVision),
        hasReasoning: planModels.some(pm => pm.aiModel.supportsReasoning),
    };
}
