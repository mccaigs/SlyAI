/**
 * Error Tracking & Observability
 * 
 * Minimal viable observability for production reliability.
 * - Request correlation IDs for tracing
 * - Structured error logging without sensitive data
 * - Environment-aware logging levels
 */

import { isProduction, getLogLevel } from "./environment";

/**
 * Generate a request correlation ID for tracing
 */
export function generateCorrelationId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Safe error context - NEVER includes sensitive data
 */
export interface ErrorContext {
  correlationId: string;
  userId?: string;
  path?: string;
  action?: string;
  provider?: string;
  model?: string;
  durationMs?: number;
  errorType?: string;
  // NO message content, NO API keys, NO PII
}

/**
 * Structured error logging without sensitive data
 */
export function logError(
  message: string,
  error: unknown,
  context: ErrorContext
): void {
  const level = getLogLevel();
  
  // In production, only log warn/error level
  if (isProduction() && level === "error" && !message.includes("CRITICAL")) {
    return;
  }

  const errorInfo = error instanceof Error 
    ? { name: error.name, type: error.constructor.name }
    : { type: typeof error };

  const logEntry = {
    timestamp: new Date().toISOString(),
    level: "ERROR",
    message,
    context: {
      ...context,
      // Sanitize: truncate userId to prefix only for privacy
      userId: context.userId ? `${context.userId.substring(0, 8)}...` : undefined,
    },
    error: errorInfo,
    // Include digest/stack only in non-production
    ...(isProduction() ? {} : { 
      stack: error instanceof Error ? error.stack : undefined 
    }),
  };

  // Output structured log
  console.error(JSON.stringify(logEntry));
}

/**
 * Log warning without sensitive data
 */
export function logWarn(
  message: string,
  context: Omit<ErrorContext, "correlationId"> & { correlationId?: string }
): void {
  const level = getLogLevel();
  if (level === "error") return;

  const logEntry = {
    timestamp: new Date().toISOString(),
    level: "WARN",
    message,
    context: {
      ...context,
      correlationId: context.correlationId || generateCorrelationId(),
      userId: context.userId ? `${context.userId.substring(0, 8)}...` : undefined,
    },
  };

  console.warn(JSON.stringify(logEntry));
}

/**
 * Log info (development/staging only)
 */
export function logInfo(
  message: string,
  context: Partial<ErrorContext>
): void {
  const level = getLogLevel();
  if (level === "error" || level === "warn") return;

  const logEntry = {
    timestamp: new Date().toISOString(),
    level: "INFO",
    message,
    context: {
      correlationId: context.correlationId || generateCorrelationId(),
      action: context.action,
      provider: context.provider,
    },
  };

  console.log(JSON.stringify(logEntry));
}
