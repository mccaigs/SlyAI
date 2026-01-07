/**
 * Request Context Management
 * 
 * Provides utilities for managing request correlation IDs and context
 * throughout the request lifecycle.
 */

import { generateId } from "@/lib/id-utils";
import { headers } from "next/headers";

/**
 * Generate a unique request ID for correlation tracking
 */
export function generateRequestId(): string {
  return `req_${generateId()}`;
}

/**
 * Extract request ID from headers (server-side only)
 * Returns existing ID if present, generates new one if not
 */
export async function getRequestId(): Promise<string> {
  const headersList = await headers();
  const existingId = headersList.get("x-request-id");
  
  if (existingId) {
    return existingId;
  }
  
  return generateRequestId();
}

/**
 * Request context interface
 */
export interface RequestContext {
  requestId: string;
  userId?: string;
  route?: string;
  method?: string;
  startTime: number;
}

/**
 * Create a request context object
 */
export function createRequestContext(params: {
  requestId?: string;
  userId?: string;
  route?: string;
  method?: string;
}): RequestContext {
  return {
    requestId: params.requestId || generateRequestId(),
    userId: params.userId,
    route: params.route,
    method: params.method,
    startTime: Date.now(),
  };
}

/**
 * Calculate request duration from context
 */
export function getRequestDuration(context: RequestContext): number {
  return Date.now() - context.startTime;
}
