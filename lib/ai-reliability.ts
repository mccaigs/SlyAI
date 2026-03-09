/**
 * AI Provider Reliability Layer
 * 
 * Circuit breaker, timeouts, and graceful degradation for AI calls.
 * Prevents cascading failures and ensures user-safe error messages.
 */

import { logError, logWarn, ErrorContext, generateCorrelationId } from "./error-tracking";

/**
 * AI Provider Configuration
 */
export interface AIProviderConfig {
  /** Request timeout in milliseconds (default: 30000) */
  timeoutMs: number;
  /** Max retries for transient failures (default: 1) */
  maxRetries: number;
  /** Retry delay in milliseconds (default: 1000) */
  retryDelayMs: number;
}

/**
 * Default configuration - conservative for production safety
 */
export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  timeoutMs: 30000,    // 30 second hard timeout
  maxRetries: 1,       // 1 retry for transient failures
  retryDelayMs: 1000,  // 1 second between retries
};

/**
 * Circuit breaker state
 */
interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number;
  isOpen: boolean;
}

// In-memory circuit breaker state (per-instance, not distributed)
const circuitBreaker: Map<string, CircuitBreakerState> = new Map();

const CIRCUIT_BREAKER_THRESHOLD = 5;      // Open after 5 failures
const CIRCUIT_BREAKER_RESET_MS = 60000;   // Try reset after 60 seconds

/**
 * User-safe error messages
 * NEVER expose internal error details to users
 */
export function getUserSafeErrorMessage(errorType: string): string {
  const messages: Record<string, string> = {
    TIMEOUT: "The AI service is taking longer than expected. Please try again in a moment.",
    CIRCUIT_OPEN: "AI features are temporarily unavailable. Please try again shortly.",
    RATE_LIMIT: "We're experiencing high demand. Please wait a moment and try again.",
    PROVIDER_ERROR: "The AI service encountered an issue. Please try again.",
    NETWORK_ERROR: "Connection to AI service failed. Please check your connection and try again.",
    UNKNOWN: "Something went wrong with the AI service. Please try again.",
    AUTH_ERROR: "Unable to access AI service. Please sign out and back in.",
  };
  return messages[errorType] || messages.UNKNOWN;
}

/**
 * Classify error type for appropriate handling
 */
export function classifyError(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    
    // Timeout patterns
    if (message.includes("timeout") || message.includes("aborted")) {
      return "TIMEOUT";
    }
    
    // Rate limit patterns
    if (message.includes("rate limit") || message.includes("too many requests") || message.includes("429")) {
      return "RATE_LIMIT";
    }
    
    // Auth patterns
    if (message.includes("auth") || message.includes("unauthorized") || message.includes("401") || message.includes("403")) {
      return "AUTH_ERROR";
    }
    
    // Network patterns
    if (message.includes("network") || message.includes("fetch") || message.includes("connect") || message.includes("econnrefused")) {
      return "NETWORK_ERROR";
    }
    
    // Provider error patterns
    if (message.includes("internal") || message.includes("server error") || message.includes("500")) {
      return "PROVIDER_ERROR";
    }
  }
  
  return "UNKNOWN";
}

/**
 * Check if circuit breaker is open for a provider
 */
function isCircuitOpen(providerKey: string): boolean {
  const state = circuitBreaker.get(providerKey);
  if (!state) return false;
  
  if (state.isOpen) {
    // Check if we should try resetting
    if (Date.now() - state.lastFailureTime > CIRCUIT_BREAKER_RESET_MS) {
      // Half-open: allow one request through
      state.isOpen = false;
      state.failures = 0;
      return false;
    }
    return true;
  }
  
  return false;
}

/**
 * Record failure in circuit breaker
 */
function recordFailure(providerKey: string): void {
  const state = circuitBreaker.get(providerKey) || {
    failures: 0,
    lastFailureTime: 0,
    isOpen: false,
  };
  
  state.failures++;
  state.lastFailureTime = Date.now();
  
  if (state.failures >= CIRCUIT_BREAKER_THRESHOLD) {
    state.isOpen = true;
    logWarn("Circuit breaker opened for provider", { 
      correlationId: generateCorrelationId(),
      action: "circuit_breaker_open",
      provider: providerKey,
    });
  }
  
  circuitBreaker.set(providerKey, state);
}

/**
 * Record success in circuit breaker (reset on success)
 */
function recordSuccess(providerKey: string): void {
  circuitBreaker.delete(providerKey);
}

/**
 * Execute AI call with timeout and circuit breaker protection
 */
export async function executeAIWithGuardrails<T>(
  providerKey: string,
  operation: () => Promise<T>,
  context: Omit<ErrorContext, "correlationId"> & { correlationId?: string },
  config: Partial<AIProviderConfig> = {}
): Promise<{ success: true; data: T } | { success: false; errorType: string; userMessage: string }> {
  const fullConfig = { ...DEFAULT_AI_CONFIG, ...config };
  const correlationId = context.correlationId || generateCorrelationId();
  const enhancedContext = { ...context, correlationId };

  // 1. Check circuit breaker
  if (isCircuitOpen(providerKey)) {
    logWarn("Circuit breaker blocked request", enhancedContext);
    return {
      success: false,
      errorType: "CIRCUIT_OPEN",
      userMessage: getUserSafeErrorMessage("CIRCUIT_OPEN"),
    };
  }

  // 2. Execute with timeout and retries
  let lastError: unknown;
  
  for (let attempt = 0; attempt <= fullConfig.maxRetries; attempt++) {
    try {
      const startTime = Date.now();
      
      // Create timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Request timeout after ${fullConfig.timeoutMs}ms`));
        }, fullConfig.timeoutMs);
      });
      
      // Race between operation and timeout
      const result = await Promise.race([operation(), timeoutPromise]);
      
      // Success - record and return
      recordSuccess(providerKey);
      
      const durationMs = Date.now() - startTime;
      return { success: true, data: result };
      
    } catch (error) {
      lastError = error;
      const errorType = classifyError(error);
      
      // Log the error (without sensitive data)
      logError(
        `AI call failed (attempt ${attempt + 1}/${fullConfig.maxRetries + 1})`,
        error,
        { ...enhancedContext, errorType }
      );
      
      // Don't retry on certain error types
      if (errorType === "AUTH_ERROR" || errorType === "RATE_LIMIT" || errorType === "CIRCUIT_OPEN") {
        recordFailure(providerKey);
        return {
          success: false,
          errorType,
          userMessage: getUserSafeErrorMessage(errorType),
        };
      }
      
      // If not the last attempt, wait before retry
      if (attempt < fullConfig.maxRetries) {
        await new Promise(resolve => setTimeout(resolve, fullConfig.retryDelayMs));
      }
    }
  }
  
  // All retries exhausted
  recordFailure(providerKey);
  const finalErrorType = classifyError(lastError);
  
  return {
    success: false,
    errorType: finalErrorType,
    userMessage: getUserSafeErrorMessage(finalErrorType),
  };
}
