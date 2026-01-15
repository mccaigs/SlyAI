/**
 * API Route Wrapper with Automatic Observability
 * 
 * Wraps API route handlers to automatically:
 * - Extract request ID from headers
 * - Track latency metrics
 * - Log requests with correlation IDs
 * - Handle errors consistently
 */

import { NextRequest, NextResponse } from "next/server";
import { Logger } from "./logger";
import { getRequestId } from "./request-context";
import { createLatencyTracker } from "./metrics";
import { logRequest } from "./logger";

export interface ApiHandlerContext {
  requestId: string;
  logger: Logger;
  userId?: string;
}

export type ApiHandler<T = unknown> = (
  request: NextRequest,
  context: ApiHandlerContext
) => Promise<NextResponse<T>>;

/**
 * Wrap an API route handler with automatic observability
 * 
 * @example
 * export const GET = withObservability(async (request, { logger, requestId }) => {
 *   logger.info("Processing request");
 *   return NextResponse.json({ success: true });
 * });
 */
export function withObservability(
  handler: ApiHandler,
  options?: {
    route?: string;
    requireAuth?: boolean;
  }
): (request: NextRequest) => Promise<NextResponse> {
  return async (request: NextRequest) => {
    const startTime = Date.now();
    let statusCode = 200;
    let userId: string | undefined;

    try {
      // Extract request ID
      const requestId = await getRequestId();
      
      // Determine route from request URL
      const url = new URL(request.url);
      const route = options?.route || url.pathname;
      const method = request.method;

      // Create logger with context
      const logger = new Logger({
        requestId,
        route,
        method,
      });

      // Start latency tracking
      const latencyTracker = createLatencyTracker(route, method);

      logger.info("Request started", {
        url: url.pathname,
        method,
      });

      // Create context
      const context: ApiHandlerContext = {
        requestId,
        logger,
        userId,
      };

      // Execute handler
      const response = await handler(request, context);
      
      // Extract status code
      statusCode = response.status;
      
      // End latency tracking
      const durationMs = latencyTracker.end(userId, statusCode);

      // Log request completion
      logger.info("Request completed", {
        statusCode,
        durationMs,
      });

      // Log to database (async, non-blocking)
      logRequest({
        correlationId: requestId,
        userId,
        endpoint: route,
        method,
        statusCode,
        durationMs,
      }).catch((error) => {
        console.error("Failed to log request to database:", error);
      });

      // Attach request ID to response headers
      response.headers.set("x-request-id", requestId);

      return response;
    } catch (error) {
      statusCode = 500;
      
      const requestId = await getRequestId();
      const logger = new Logger({ requestId });
      
      logger.error("Request failed", error, {
        statusCode,
      });

      // Log error to database
      logRequest({
        correlationId: requestId,
        userId,
        endpoint: options?.route || new URL(request.url).pathname,
        method: request.method,
        statusCode,
        durationMs: Date.now() - startTime,
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        errorStack: error instanceof Error ? error.stack : undefined,
      }).catch((dbError) => {
        console.error("Failed to log error to database:", dbError);
      });

      return NextResponse.json(
        {
          error: "Internal server error",
          message: error instanceof Error ? error.message : "Unknown error",
          requestId,
        },
        { 
          status: 500,
          headers: {
            "x-request-id": requestId,
          },
        }
      );
    }
  };
}
