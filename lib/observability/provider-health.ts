/**
 * AI Provider Health & Performance Tracking
 * 
 * Tracks provider success rates, latency, and costs for observability.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { Decimal } from "@prisma/client/runtime/library";

export interface ProviderMetrics {
  providerId: string;
  modelId?: string;
  success: boolean;
  latencyMs: number;
  costUsd?: number;
  errorType?: string;
}

/**
 * Record a provider request for health tracking
 */
export async function recordProviderMetrics(metrics: ProviderMetrics): Promise<void> {
  // This is fire-and-forget - don't block on it
  try {
    // In production, you'd aggregate these in memory and flush periodically
    // For now, we'll just log them
    console.log(JSON.stringify({
      type: "provider_metrics",
      ...metrics,
      timestamp: new Date().toISOString(),
    }));
  } catch (error) {
    console.error("Failed to record provider metrics:", error);
  }
}

/**
 * Calculate and store aggregated provider health metrics
 * Should be run periodically (e.g., every 5 minutes)
 */
export async function aggregateProviderHealth(
  providerId: string,
  windowStart: Date,
  windowEnd: Date
): Promise<void> {
  // Get all usage logs for this provider in the time window
  const logs = await prisma.usageLog.findMany({
    where: {
      createdAt: {
        gte: windowStart,
        lte: windowEnd,
      },
    },
  });

  // Calculate metrics
  const requestCount = logs.length;
  const totalCost = logs.reduce((sum, log) => sum + Number(log.costUsd), 0);

  // Store aggregated health log
  await prisma.providerHealthLog.create({
    data: {
      id: generateId(),
      providerId,
      requestCount,
      successCount: requestCount, // We'd track failures separately
      failureCount: 0,
      timeoutCount: 0,
      totalCostUsd: new Decimal(totalCost),
      windowStart,
      windowEnd,
    },
  });
}

/**
 * Get provider health summary for admin dashboard
 */
export async function getProviderHealthSummary(
  providerId: string,
  hoursBack: number = 24
): Promise<{
  requestCount: number;
  successRate: number;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  p99LatencyMs: number | null;
  totalCostUsd: number;
}> {
  const since = new Date(Date.now() - hoursBack * 60 * 60 * 1000);

  const logs = await prisma.providerHealthLog.findMany({
    where: {
      providerId,
      windowStart: {
        gte: since,
      },
    },
  });

  if (logs.length === 0) {
    return {
      requestCount: 0,
      successRate: 0,
      avgLatencyMs: null,
      p95LatencyMs: null,
      p99LatencyMs: null,
      totalCostUsd: 0,
    };
  }

  const totalRequests = logs.reduce((sum, log) => sum + log.requestCount, 0);
  const totalSuccess = logs.reduce((sum, log) => sum + log.successCount, 0);
  const totalCost = logs.reduce((sum, log) => sum + Number(log.totalCostUsd), 0);

  // Calculate average latencies
  const latencies = logs
    .filter(log => log.avgLatencyMs !== null)
    .map(log => log.avgLatencyMs!);
  
  const avgLatency = latencies.length > 0
    ? latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length
    : null;

  // Get P95 and P99 (simplified - would need more sophisticated calculation)
  const p95Latencies = logs
    .filter(log => log.p95LatencyMs !== null)
    .map(log => log.p95LatencyMs!);
  const p95 = p95Latencies.length > 0
    ? Math.max(...p95Latencies)
    : null;

  const p99Latencies = logs
    .filter(log => log.p99LatencyMs !== null)
    .map(log => log.p99LatencyMs!);
  const p99 = p99Latencies.length > 0
    ? Math.max(...p99Latencies)
    : null;

  return {
    requestCount: totalRequests,
    successRate: totalRequests > 0 ? totalSuccess / totalRequests : 0,
    avgLatencyMs: avgLatency,
    p95LatencyMs: p95,
    p99LatencyMs: p99,
    totalCostUsd: totalCost,
  };
}

/**
 * Check if a provider is healthy
 */
export async function isProviderHealthy(
  providerId: string,
  thresholds: {
    minSuccessRate?: number; // Default 0.95 (95%)
    maxAvgLatencyMs?: number; // Default 5000ms
  } = {}
): Promise<boolean> {
  const minSuccessRate = thresholds.minSuccessRate ?? 0.95;
  const maxAvgLatencyMs = thresholds.maxAvgLatencyMs ?? 5000;

  const health = await getProviderHealthSummary(providerId, 1); // Last hour

  if (health.requestCount === 0) {
    // No recent requests - assume healthy
    return true;
  }

  if (health.successRate < minSuccessRate) {
    return false;
  }

  if (health.avgLatencyMs !== null && health.avgLatencyMs > maxAvgLatencyMs) {
    return false;
  }

  return true;
}
