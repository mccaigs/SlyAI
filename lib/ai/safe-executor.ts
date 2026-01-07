/**
 * Safe AI Executor with Production Guardrails
 * 
 * Wraps AI execution with all safety checks:
 * - Emergency controls
 * - Rate limiting
 * - Cost guardrails
 * - Incident logging
 * - Safe degradation
 */

import { executeAiTask, executeAiTaskStream, type ExecuteAiTaskRequest } from "./executor";
import { assertPlatformNotFrozen, assertAiExecutionEnabled } from "@/lib/emergency";
import { checkAiExecutionRateLimit } from "@/lib/rate-limit";
import { enforceSpendLimits } from "@/lib/cost-guardrails";
import { estimateCostUsd } from "./cost";
import { estimateTotalTokens } from "./tokens";
import { createRequestLogger } from "@/lib/observability/logger";
import { toSafeErrorResponse, shouldLogAsIncident } from "@/lib/safe-degradation";
import { logIncident } from "@/lib/incident";

/**
 * Execute AI task with full safety checks
 */
export async function safeExecuteAiTask(request: ExecuteAiTaskRequest) {
  const logger = createRequestLogger({
    endpoint: "/ai/execute",
    method: "POST",
    userId: request.userId,
  });

  try {
    // 1. Check emergency controls
    await assertPlatformNotFrozen(logger);
    await assertAiExecutionEnabled(logger);

    // 2. Check rate limits
    await checkAiExecutionRateLimit(request.userId, logger);

    // 3. Estimate cost and check spend limits
    const tokenEstimate = estimateTotalTokens(
      request.messages,
      request.taskType,
      request.options?.maxTokens
    );

    // Rough cost estimate (will be refined by routing)
    const estimatedCost = estimateCostUsd(
      { inputPricePerM: 3, outputPricePerM: 15 }, // Conservative estimate
      tokenEstimate.estimatedInputTokens,
      tokenEstimate.estimatedOutputTokens
    );

    await enforceSpendLimits(request.userId, Number(estimatedCost.totalCostUsd), logger);

    // 4. Execute AI task
    logger.info("Executing AI task", {
      taskType: request.taskType,
      estimatedTokens: tokenEstimate.estimatedInputTokens + tokenEstimate.estimatedOutputTokens,
      estimatedCost: estimatedCost.totalCostUsd,
    });

    const result = await executeAiTask(request);

    logger.info("AI task completed", {
      actualTokens: result.usage.totalTokens,
      actualCost: result.usage.costUsd,
    });

    return result;

  } catch (error) {
    // Log incident if critical
    if (shouldLogAsIncident(error)) {
      await logIncident(
        {
          category: "unknown",
          severity: "high",
          message: "AI execution failed",
          correlationId: logger.getCorrelationId(),
          userId: request.userId,
          error: error instanceof Error ? error : undefined,
        },
        logger
      );
    }

    // Convert to safe error response
    const safeError = toSafeErrorResponse(error);
    logger.error("AI task failed", error, { safeError });

    throw error;
  }
}

/**
 * Execute AI task with streaming and full safety checks
 */
export async function safeExecuteAiTaskStream(request: ExecuteAiTaskRequest) {
  const logger = createRequestLogger({
    endpoint: "/ai/execute-stream",
    method: "POST",
    userId: request.userId,
  });

  try {
    // 1. Check emergency controls
    await assertPlatformNotFrozen(logger);
    await assertAiExecutionEnabled(logger);

    // 2. Check rate limits
    await checkAiExecutionRateLimit(request.userId, logger);

    // 3. Estimate cost and check spend limits
    const tokenEstimate = estimateTotalTokens(
      request.messages,
      request.taskType,
      request.options?.maxTokens
    );

    const estimatedCost = estimateCostUsd(
      { inputPricePerM: 3, outputPricePerM: 15 },
      tokenEstimate.estimatedInputTokens,
      tokenEstimate.estimatedOutputTokens
    );

    await enforceSpendLimits(request.userId, Number(estimatedCost.totalCostUsd), logger);

    // 4. Execute streaming AI task
    logger.info("Executing streaming AI task", {
      taskType: request.taskType,
      estimatedTokens: tokenEstimate.estimatedInputTokens + tokenEstimate.estimatedOutputTokens,
      estimatedCost: estimatedCost.totalCostUsd,
    });

    const result = await executeAiTaskStream(request);

    return result;

  } catch (error) {
    // Log incident if critical
    if (shouldLogAsIncident(error)) {
      await logIncident(
        {
          category: "unknown",
          severity: "high",
          message: "Streaming AI execution failed",
          correlationId: logger.getCorrelationId(),
          userId: request.userId,
          error: error instanceof Error ? error : undefined,
        },
        logger
      );
    }

    logger.error("Streaming AI task failed", error);
    throw error;
  }
}
