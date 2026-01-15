/**
 * Structured Logging & Observability
 * 
 * Provides correlation IDs, structured logging, and request tracking.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";

export interface LogContext {
  requestId?: string;
  userId?: string;
  sessionId?: string;
  route?: string;
  method?: string;
  metadata?: Record<string, unknown>;
}

export type LogLevel = "debug" | "info" | "warn" | "error";

/**
 * Generate a unique request ID for request tracing
 * @deprecated Use generateRequestId from request-context instead
 */
export function generateCorrelationId(): string {
  return `req_${generateId()}`;
}

/**
 * Structured logger with request ID support
 */
export class Logger {
  private context: LogContext;

  constructor(context: LogContext = {}) {
    this.context = {
      requestId: context.requestId || generateCorrelationId(),
      ...context,
    };
  }

  private formatMessage(level: LogLevel, message: string, data?: Record<string, unknown>) {
    return JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      requestId: this.context.requestId,
      userId: this.context.userId,
      sessionId: this.context.sessionId,
      route: this.context.route,
      method: this.context.method,
      message,
      ...data,
    });
  }

  debug(message: string, data?: Record<string, unknown>) {
    console.debug(this.formatMessage("debug", message, data));
  }

  info(message: string, data?: Record<string, unknown>) {
    console.info(this.formatMessage("info", message, data));
  }

  warn(message: string, data?: Record<string, unknown>) {
    console.warn(this.formatMessage("warn", message, data));
  }

  error(message: string, error?: Error | unknown, data?: Record<string, unknown>) {
    const errorData = error instanceof Error
      ? {
          errorMessage: error.message,
          errorStack: error.stack,
          ...data,
        }
      : { error, ...data };

    console.error(this.formatMessage("error", message, errorData));
  }

  getRequestId(): string {
    return this.context.requestId!;
  }

  /** @deprecated Use getRequestId instead */
  getCorrelationId(): string {
    return this.getRequestId();
  }

  withContext(additionalContext: Partial<LogContext>): Logger {
    return new Logger({
      ...this.context,
      ...additionalContext,
    });
  }
}

/**
 * Create a logger for a specific request
 */
export function createRequestLogger(context: LogContext): Logger {
  return new Logger(context);
}

/**
 * Log request to database for observability
 */
export async function logRequest(params: {
  correlationId: string;
  userId?: string;
  sessionId?: string;
  endpoint: string;
  method: string;
  statusCode?: number;
  durationMs?: number;
  errorMessage?: string;
  errorStack?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.requestLog.create({
      data: {
        id: generateId(),
        correlationId: params.correlationId,
        userId: params.userId,
        sessionId: params.sessionId,
        endpoint: params.endpoint,
        method: params.method,
        statusCode: params.statusCode,
        durationMs: params.durationMs,
        errorMessage: params.errorMessage,
        errorStack: params.errorStack,
        metadata: params.metadata as never,
      },
    });
  } catch (error) {
    // Don't let logging failures break the app
    console.error("Failed to log request:", error);
  }
}

/**
 * Middleware helper to track request timing
 */
export function trackRequestTiming() {
  const startTime = Date.now();

  return {
    end: () => Date.now() - startTime,
  };
}

/**
 * Get request logs for debugging (admin only)
 */
export async function getRequestLogs(params: {
  correlationId?: string;
  userId?: string;
  statusCode?: number;
  limit?: number;
  offset?: number;
}) {
  return prisma.requestLog.findMany({
    where: {
      correlationId: params.correlationId,
      userId: params.userId,
      statusCode: params.statusCode,
    },
    orderBy: { createdAt: "desc" },
    take: params.limit || 100,
    skip: params.offset || 0,
  });
}
