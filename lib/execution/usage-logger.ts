/**
 * Usage Logging Hook
 * 
 * Logs tool usage for enforcement tracking and analytics
 */

import { api } from "../../convex/_generated/api";

export interface ToolUsageLog {
  tool: string;
  plan: string;
  tokens: {
    input: number;
    output: number;
    total: number;
  };
  latency: number;
  cost: {
    cents: number;
    usd: string;
  };
  model: string;
  timestamp: string;
  correlationId?: string;
}

export interface UsageLoggerOptions {
  sessionId?: string;
  userId?: string;
  correlationId?: string;
}

/**
 * Log tool usage to Convex
 * This integrates with existing usage enforcement without changing caps
 */
export async function logToolUsage(
  ctx: any,
  usage: Omit<ToolUsageLog, 'timestamp'>,
  options: UsageLoggerOptions = {}
): Promise<void> {
  try {
    // Log to existing usage enforcement system
    await ctx.runMutation(api.usageEnforcement.logUsage, {
      sessionId: options.sessionId?.toString(),
      type: usage.tool, // Use tool as the type
      modelId: usage.model,
      inputTokens: usage.tokens.input,
      outputTokens: usage.tokens.output,
      costCents: usage.cost.cents,
      costUsd: usage.cost.usd,
    });

    // Log detailed tool usage for analytics
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "tool_usage",
      data: {
        tool: usage.tool,
        plan: usage.plan,
        model: usage.model,
        tokens: usage.tokens,
        latency: usage.latency,
        cost: usage.cost,
        correlationId: options.correlationId,
        // Sanitize userId
        userId: options.userId ? `${String(options.userId).substring(0, 8)}...` : undefined,
        sessionId: options.sessionId?.toString(),
      }
    }));

  } catch (error) {
    // Log error but don't fail the request
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "tool_usage_log_failed",
      source: "usage-logger",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
  }
}

/**
 * Create usage log entry from completion data
 */
export function createUsageLog(
  tool: string,
  plan: string,
  model: string,
  completion: any,
  startTime: number,
  inputTokens?: number
): ToolUsageLog {
  const endTime = Date.now();
  const latency = endTime - startTime;
  
  // Extract or estimate tokens
  const promptTokens = completion.usage?.prompt_tokens || inputTokens || 0;
  const completionTokens = completion.usage?.completion_tokens || 0;
  const totalTokens = completion.usage?.total_tokens || promptTokens + completionTokens;
  
  // Calculate provider cost estimate from token usage.
  const providerCostUsd = estimateProviderCostUsd(model, totalTokens);
  const costCents = Math.ceil(providerCostUsd * 100);

  // PHASE 8: Warn at source when cost is non-zero but tokens are zero
  if (costCents > 0 && totalTokens === 0) {
    console.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "WARN",
      event: "usage_drift_at_source",
      source: "usage-logger.createUsageLog",
      tool,
      model,
      costCents,
      totalTokens,
    }));
  }

  return {
    tool,
    plan,
    tokens: {
      input: promptTokens,
      output: completionTokens,
      total: totalTokens,
    },
    latency,
    cost: {
      cents: costCents,
      usd: providerCostUsd.toFixed(6),
    },
    model,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Estimate provider USD cost from token count.
 * Uses conservative per-1K model pricing estimates.
 */
export function estimateProviderCostUsd(model: string, totalTokens: number): number {
  const safeTokens = Math.max(0, Number.isFinite(totalTokens) ? totalTokens : 0);
  const costPer1KTokensUsd = getModelCostPer1KTokensUsd(model);
  return (safeTokens / 1000) * costPer1KTokensUsd;
}

function getModelCostPer1KTokensUsd(model: string): number {
  if (model.includes("gpt-4")) return 0.03;
  if (model.includes("claude-3.5")) return 0.02;
  if (model.includes("claude-3")) return 0.01;
  return 0.01;
}
