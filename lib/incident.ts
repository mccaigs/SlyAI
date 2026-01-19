/**
 * Incident Logging & Escalation
 * 
 * Categorizes errors for rapid incident response.
 * All critical incidents logged with correlation IDs.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { Logger } from "@/lib/observability/logger";
import type { Prisma } from "@prisma/client";

export type IncidentCategory =
  | "provider_outage"
  | "cost_anomaly"
  | "auth_failure"
  | "data_integrity"
  | "rate_limit_breach"
  | "spend_limit_breach"
  | "circuit_breaker_open"
  | "encryption_failure"
  | "gdpr_failure"
  | "unknown";

export type IncidentSeverity = "critical" | "high" | "medium" | "low";

export interface IncidentDetails {
  category: IncidentCategory;
  severity: IncidentSeverity;
  message: string;
  correlationId?: string;
  userId?: string;
  providerId?: string;
  error?: Error;
  metadata?: Record<string, unknown>;
}

/**
 * Log an incident
 */
export async function logIncident(details: IncidentDetails, logger?: Logger): Promise<string> {
  const incidentId = generateId();

  const logData = {
    incidentId,
    category: details.category,
    severity: details.severity,
    message: details.message,
    correlationId: details.correlationId,
    userId: details.userId,
    providerId: details.providerId,
    errorMessage: details.error?.message,
    errorStack: details.error?.stack,
    metadata: details.metadata,
    timestamp: new Date().toISOString(),
  };

  // Log to console with structured format
  if (details.severity === "critical") {
    console.error("CRITICAL INCIDENT:", JSON.stringify(logData, null, 2));
  } else {
    console.warn("INCIDENT:", JSON.stringify(logData, null, 2));
  }

  // Log via logger if provided
  if (logger) {
    if (details.severity === "critical") {
      logger.error(`[${details.category}] ${details.message}`, details.error, details.metadata);
    } else {
      logger.warn(`[${details.category}] ${details.message}`, details.metadata);
    }
  }

  // Store in database for analysis
  try {
    await prisma.requestLog.create({
      data: {
        id: incidentId,
        correlationId: details.correlationId || incidentId,
        userId: details.userId,
        endpoint: `incident:${details.category}`,
        method: "INCIDENT",
        statusCode: details.severity === "critical" ? 500 : 400,
        errorMessage: details.message,
        errorStack: details.error?.stack,
        metadata: {
          category: details.category,
          severity: details.severity,
          providerId: details.providerId,
          ...details.metadata,
        } as never,
      },
    });
  } catch (error) {
    console.error("Failed to log incident to database:", error);
  }

  return incidentId;
}

/**
 * Log provider outage incident
 */
export async function logProviderOutage(
  providerId: string,
  error: Error,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "provider_outage",
      severity: "high",
      message: `Provider ${providerId} is experiencing issues`,
      correlationId,
      providerId,
      error,
      metadata: {
        errorType: error.name,
        errorMessage: error.message,
      },
    },
    logger
  );
}

/**
 * Log cost anomaly incident
 */
export async function logCostAnomaly(
  userId: string,
  expectedCost: number,
  actualCost: number,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  const severity: IncidentSeverity = actualCost > expectedCost * 3 ? "critical" : "high";

  return logIncident(
    {
      category: "cost_anomaly",
      severity,
      message: `Cost anomaly detected: expected $${expectedCost.toFixed(4)}, actual $${actualCost.toFixed(4)}`,
      correlationId,
      userId,
      metadata: {
        expectedCost,
        actualCost,
        multiplier: actualCost / expectedCost,
      },
    },
    logger
  );
}

/**
 * Log auth failure incident
 */
export async function logAuthFailure(
  reason: string,
  identifier: string,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "auth_failure",
      severity: "medium",
      message: `Authentication failed: ${reason}`,
      correlationId,
      metadata: {
        reason,
        identifier,
      },
    },
    logger
  );
}

/**
 * Log data integrity issue
 */
export async function logDataIntegrityIssue(
  description: string,
  userId?: string,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "data_integrity",
      severity: "critical",
      message: `Data integrity issue: ${description}`,
      correlationId,
      userId,
      metadata: {
        description,
      },
    },
    logger
  );
}

/**
 * Log rate limit breach
 */
export async function logRateLimitBreach(
  userId: string,
  limit: number,
  actual: number,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "rate_limit_breach",
      severity: "medium",
      message: `Rate limit breached: ${actual} requests (limit: ${limit})`,
      correlationId,
      userId,
      metadata: {
        limit,
        actual,
        overage: actual - limit,
      },
    },
    logger
  );
}

/**
 * Log spend limit breach
 */
export async function logSpendLimitBreach(
  userId: string,
  limitType: "daily" | "monthly" | "global",
  limit: number,
  actual: number,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  const severity: IncidentSeverity = limitType === "global" ? "critical" : "high";

  return logIncident(
    {
      category: "spend_limit_breach",
      severity,
      message: `${limitType} spend limit breached: $${actual.toFixed(2)} (limit: $${limit.toFixed(2)})`,
      correlationId,
      userId,
      metadata: {
        limitType,
        limit,
        actual,
        overage: actual - limit,
      },
    },
    logger
  );
}

/**
 * Log circuit breaker open
 */
export async function logCircuitBreakerOpen(
  providerId: string,
  failureCount: number,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "circuit_breaker_open",
      severity: "high",
      message: `Circuit breaker opened for provider ${providerId} after ${failureCount} failures`,
      correlationId,
      providerId,
      metadata: {
        failureCount,
      },
    },
    logger
  );
}

/**
 * Log encryption failure
 */
export async function logEncryptionFailure(
  operation: "encrypt" | "decrypt",
  error: Error,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "encryption_failure",
      severity: "critical",
      message: `Encryption ${operation} failed`,
      correlationId,
      error,
      metadata: {
        operation,
      },
    },
    logger
  );
}

/**
 * Log GDPR operation failure
 */
export async function logGdprFailure(
  operation: "export" | "delete",
  userId: string,
  error: Error,
  correlationId?: string,
  logger?: Logger
): Promise<string> {
  return logIncident(
    {
      category: "gdpr_failure",
      severity: "critical",
      message: `GDPR ${operation} operation failed for user ${userId}`,
      correlationId,
      userId,
      error,
      metadata: {
        operation,
      },
    },
    logger
  );
}

/**
 * Get recent incidents (admin dashboard)
 */
export async function getRecentIncidents(
  category?: IncidentCategory,
  limit: number = 50
): Promise<Array<{
  id: string;
  category: string;
  severity: string;
  message: string;
  timestamp: Date;
  userId?: string;
  providerId?: string;
}>> {
  const logs = await prisma.requestLog.findMany({
    where: {
      method: "INCIDENT",
      ...(category && {
        endpoint: `incident:${category}`,
      }),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return logs.map(log => {
    const metadata =
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Prisma.JsonObject)
        : {};
    const categoryValue = typeof metadata.category === "string" ? metadata.category : "unknown";
    const severityValue = typeof metadata.severity === "string" ? metadata.severity : "unknown";
    const providerId = typeof metadata.providerId === "string" ? metadata.providerId : undefined;

    return {
      id: log.id,
      category: categoryValue,
      severity: severityValue,
      message: log.errorMessage || "Unknown incident",
      timestamp: log.createdAt,
      userId: log.userId || undefined,
      providerId,
    };
  });
}

/**
 * Get incident statistics (admin dashboard)
 */
export async function getIncidentStats(hoursBack: number = 24): Promise<{
  total: number;
  byCategory: Record<IncidentCategory, number>;
  bySeverity: Record<IncidentSeverity, number>;
  critical: number;
}> {
  const since = new Date(Date.now() - hoursBack * 60 * 60 * 1000);

  const logs = await prisma.requestLog.findMany({
    where: {
      method: "INCIDENT",
      createdAt: { gte: since },
    },
  });

  const byCategory: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  let critical = 0;

  for (const log of logs) {
    const metadata = log.metadata as Record<string, unknown>;
    const category = metadata?.category || "unknown";
    const severity = metadata?.severity || "unknown";

    byCategory[category as string] = (byCategory[category as string] || 0) + 1;
    bySeverity[severity as string] = (bySeverity[severity as string] || 0) + 1;

    if (severity === "critical") {
      critical++;
    }
  }

  return {
    total: logs.length,
    byCategory: byCategory as Record<IncidentCategory, number>,
    bySeverity: bySeverity as Record<IncidentSeverity, number>,
    critical,
  };
}
