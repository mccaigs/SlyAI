/**
 * Circuit Breaker for AI Providers
 * 
 * Prevents cascading failures by automatically disabling failing providers
 * and providing graceful fallback to secondary providers.
 */

import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";

export type CircuitState = "closed" | "open" | "half_open";

export interface CircuitBreakerConfig {
  failureThreshold: number; // Number of failures before opening circuit
  timeoutMs: number; // Timeout for provider requests
  resetTimeoutMs: number; // Time before attempting half-open
  halfOpenMaxAttempts: number; // Max attempts in half-open state
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  timeoutMs: 30000, // 30 seconds
  resetTimeoutMs: 60000, // 1 minute
  halfOpenMaxAttempts: 3,
};

/**
 * Get circuit breaker state for a provider
 */
export async function getCircuitState(providerId: string): Promise<CircuitState> {
  const state = await prisma.circuitBreakerState.findUnique({
    where: { providerId },
  });

  if (!state) {
    return "closed";
  }

  // Check if we should transition from open to half-open
  if (state.state === "open" && state.nextRetryAt && new Date() >= state.nextRetryAt) {
    await transitionToHalfOpen(providerId);
    return "half_open";
  }

  return state.state as CircuitState;
}

/**
 * Record a successful provider call
 */
export async function recordSuccess(providerId: string, logger?: Logger): Promise<void> {
  const state = await prisma.circuitBreakerState.findUnique({
    where: { providerId },
  });

  if (!state) {
    return;
  }

  if (state.state === "half_open") {
    // Success in half-open state - close the circuit
    await prisma.circuitBreakerState.update({
      where: { providerId },
      data: {
        state: "closed",
        failureCount: 0,
        lastFailureAt: null,
        openedAt: null,
        halfOpenAt: null,
        nextRetryAt: null,
      },
    });
    logger?.info("Circuit breaker closed", { providerId });
  } else if (state.state === "closed" && state.failureCount > 0) {
    // Reset failure count on success
    await prisma.circuitBreakerState.update({
      where: { providerId },
      data: { failureCount: 0 },
    });
  }
}

/**
 * Record a failed provider call
 */
export async function recordFailure(
  providerId: string,
  error: Error,
  config: CircuitBreakerConfig = DEFAULT_CONFIG,
  logger?: Logger
): Promise<void> {
  const now = new Date();
  
  const state = await prisma.circuitBreakerState.upsert({
    where: { providerId },
    update: {
      failureCount: { increment: 1 },
      lastFailureAt: now,
      metadata: {
        lastError: error.message,
        lastErrorStack: error.stack,
      },
    },
    create: {
      providerId,
      state: "closed",
      failureCount: 1,
      lastFailureAt: now,
      metadata: {
        lastError: error.message,
      },
    },
  });

  const newFailureCount = state.failureCount + 1;

  // Check if we should open the circuit
  if (state.state === "closed" && newFailureCount >= config.failureThreshold) {
    const nextRetryAt = new Date(now.getTime() + config.resetTimeoutMs);
    
    await prisma.circuitBreakerState.update({
      where: { providerId },
      data: {
        state: "open",
        openedAt: now,
        nextRetryAt,
      },
    });

    logger?.error("Circuit breaker opened", error, {
      providerId,
      failureCount: newFailureCount,
      nextRetryAt: nextRetryAt.toISOString(),
    });
  } else if (state.state === "half_open") {
    // Failure in half-open state - reopen the circuit
    const nextRetryAt = new Date(now.getTime() + config.resetTimeoutMs);
    
    await prisma.circuitBreakerState.update({
      where: { providerId },
      data: {
        state: "open",
        openedAt: now,
        nextRetryAt,
      },
    });

    logger?.error("Circuit breaker reopened", error, { providerId });
  }
}

/**
 * Transition circuit to half-open state
 */
async function transitionToHalfOpen(providerId: string): Promise<void> {
  await prisma.circuitBreakerState.update({
    where: { providerId },
    data: {
      state: "half_open",
      halfOpenAt: new Date(),
      failureCount: 0,
    },
  });
}

/**
 * Check if a provider call should be allowed
 */
export async function shouldAllowRequest(providerId: string): Promise<boolean> {
  const state = await getCircuitState(providerId);
  return state !== "open";
}

/**
 * Execute a function with circuit breaker protection
 */
export async function executeWithCircuitBreaker<T>(
  providerId: string,
  fn: () => Promise<T>,
  config: CircuitBreakerConfig = DEFAULT_CONFIG,
  logger?: Logger
): Promise<T> {
  // Check if circuit is open
  const allowed = await shouldAllowRequest(providerId);
  if (!allowed) {
    const error = new Error(`Circuit breaker is open for provider ${providerId}`);
    logger?.warn("Request blocked by circuit breaker", { providerId });
    throw error;
  }

  // Execute with timeout
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Provider request timeout")), config.timeoutMs);
    });

    const result = await Promise.race([fn(), timeoutPromise]);
    
    // Record success
    await recordSuccess(providerId, logger);
    
    return result;
  } catch (error) {
    // Record failure
    await recordFailure(
      providerId,
      error instanceof Error ? error : new Error(String(error)),
      config,
      logger
    );
    throw error;
  }
}

/**
 * Get all circuit breaker states (for admin dashboard)
 */
export async function getAllCircuitStates(): Promise<Array<{
  providerId: string;
  state: CircuitState;
  failureCount: number;
  lastFailureAt: Date | null;
  nextRetryAt: Date | null;
}>> {
  const states = await prisma.circuitBreakerState.findMany({
    orderBy: { updatedAt: "desc" },
  });

  return states.map(state => ({
    providerId: state.providerId,
    state: state.state as CircuitState,
    failureCount: state.failureCount,
    lastFailureAt: state.lastFailureAt,
    nextRetryAt: state.nextRetryAt,
  }));
}

/**
 * Manually reset a circuit breaker (admin only)
 */
export async function resetCircuitBreaker(providerId: string): Promise<void> {
  await prisma.circuitBreakerState.update({
    where: { providerId },
    data: {
      state: "closed",
      failureCount: 0,
      lastFailureAt: null,
      openedAt: null,
      halfOpenAt: null,
      nextRetryAt: null,
    },
  });
}
