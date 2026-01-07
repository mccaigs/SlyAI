/**
 * Safe Degradation Rules
 * 
 * Defines calm, user-facing behavior when systems fail.
 * Never exposes stack traces or internals to users.
 */

import { EmergencyError } from "@/lib/emergency";
import { RateLimitError } from "@/lib/rate-limit";
import { SpendLimitError } from "@/lib/cost-guardrails";
import { AiExecutionError } from "@/lib/ai/executor";

export interface SafeErrorResponse {
  userMessage: string;
  errorCode: string;
  retryable: boolean;
  retryAfter?: number; // seconds
  supportAction?: string;
}

/**
 * Convert any error to a safe, user-facing response
 */
export function toSafeErrorResponse(error: unknown): SafeErrorResponse {
  // Emergency errors (platform frozen, AI disabled, etc.)
  if (error instanceof EmergencyError) {
    return {
      userMessage: getEmergencyMessage(error.code),
      errorCode: error.code,
      retryable: true,
      supportAction: "Please check our status page for updates.",
    };
  }

  // Rate limit errors
  if (error instanceof RateLimitError) {
    return {
      userMessage: "You're making requests too quickly. Please slow down.",
      errorCode: "RATE_LIMIT_EXCEEDED",
      retryable: true,
      retryAfter: error.retryAfter,
      supportAction: `Please wait ${error.retryAfter} seconds before trying again.`,
    };
  }

  // Spend limit errors
  if (error instanceof SpendLimitError) {
    return {
      userMessage: getSpendLimitMessage(error),
      errorCode: `SPEND_LIMIT_${error.limitType.toUpperCase()}`,
      retryable: error.limitType === "daily", // Daily limits reset, monthly don't
      supportAction: error.limitType === "monthly" 
        ? "Consider upgrading your plan for more usage."
        : "Your limit will reset tomorrow.",
    };
  }

  // AI execution errors
  if (error instanceof AiExecutionError) {
    return {
      userMessage: error.userMessage,
      errorCode: error.code,
      retryable: error.code !== "UPGRADE_REQUIRED",
      supportAction: error.code === "UPGRADE_REQUIRED"
        ? "Upgrade your plan to access this feature."
        : "Please try again in a moment.",
    };
  }

  // Generic errors - never expose internals
  if (error instanceof Error) {
    // Log the real error server-side
    console.error("Unhandled error:", error);

    return {
      userMessage: "Something went wrong. We've been notified and are looking into it.",
      errorCode: "INTERNAL_ERROR",
      retryable: true,
      supportAction: "Please try again in a few minutes. If the problem persists, contact support.",
    };
  }

  // Unknown error type
  console.error("Unknown error type:", error);
  return {
    userMessage: "An unexpected error occurred. Please try again.",
    errorCode: "UNKNOWN_ERROR",
    retryable: true,
    supportAction: "If this continues, please contact support.",
  };
}

/**
 * Emergency state messages
 */
function getEmergencyMessage(code: string): string {
  switch (code) {
    case "PLATFORM_FROZEN":
      return "We're performing essential maintenance. The platform will be back shortly.";
    case "AI_DISABLED":
      return "AI features are temporarily unavailable while we perform updates.";
    case "PROVIDER_DISABLED":
      return "This AI service is temporarily unavailable. Please try a different model.";
    case "READ_ONLY_MODE":
      return "The platform is currently in read-only mode. You can view content but cannot make changes.";
    default:
      return "This feature is temporarily unavailable. Please try again later.";
  }
}

/**
 * Spend limit messages
 */
function getSpendLimitMessage(error: SpendLimitError): string {
  switch (error.limitType) {
    case "daily":
      return "You've reached your daily AI usage limit. Your limit will reset tomorrow.";
    case "monthly":
      return "You've reached your monthly AI usage limit. Upgrade your plan for more usage.";
    case "global":
      return "AI services are experiencing high demand. Please try again in a few minutes.";
    default:
      return "You've reached your AI usage limit. Please try again later.";
  }
}

/**
 * Degradation scenarios and their user-facing messages
 */
export const DEGRADATION_SCENARIOS = {
  ALL_PROVIDERS_DOWN: {
    userMessage: "AI services are temporarily unavailable. We're working to restore them.",
    errorCode: "ALL_PROVIDERS_DOWN",
    retryable: true,
    supportAction: "Please check back in a few minutes.",
  },
  
  COST_LIMIT_HIT: {
    userMessage: "You've reached your usage limit for this period.",
    errorCode: "COST_LIMIT_HIT",
    retryable: false,
    supportAction: "Upgrade your plan or wait for your limit to reset.",
  },
  
  FEATURE_DISABLED: {
    userMessage: "This feature is temporarily disabled.",
    errorCode: "FEATURE_DISABLED",
    retryable: true,
    supportAction: "Please try again later or contact support.",
  },
  
  DATABASE_ERROR: {
    userMessage: "We're experiencing technical difficulties. Please try again.",
    errorCode: "DATABASE_ERROR",
    retryable: true,
    supportAction: "If this persists, please contact support.",
  },
  
  AUTHENTICATION_REQUIRED: {
    userMessage: "Please sign in to continue.",
    errorCode: "AUTHENTICATION_REQUIRED",
    retryable: false,
    supportAction: "Sign in or create an account to use this feature.",
  },
} as const;

/**
 * Format error response for API
 */
export function formatErrorResponse(error: unknown): {
  error: {
    message: string;
    code: string;
    retryable: boolean;
    retryAfter?: number;
  };
} {
  const safeError = toSafeErrorResponse(error);
  
  return {
    error: {
      message: safeError.userMessage,
      code: safeError.errorCode,
      retryable: safeError.retryable,
      ...(safeError.retryAfter && { retryAfter: safeError.retryAfter }),
    },
  };
}

/**
 * Check if error should be logged as incident
 */
export function shouldLogAsIncident(error: unknown): boolean {
  // Always log emergency errors
  if (error instanceof EmergencyError) {
    return true;
  }

  // Log spend limit breaches
  if (error instanceof SpendLimitError && error.limitType === "global") {
    return true;
  }

  // Log AI execution errors (except upgrade required)
  if (error instanceof AiExecutionError && error.code !== "UPGRADE_REQUIRED") {
    return true;
  }

  // Don't log rate limits (too noisy)
  if (error instanceof RateLimitError) {
    return false;
  }

  // Log all other errors
  return true;
}

/**
 * Get user-friendly status message for system health
 */
export function getSystemStatusMessage(status: {
  platformFrozen: boolean;
  aiExecutionEnabled: boolean;
  readOnlyMode: boolean;
}): string {
  if (status.platformFrozen) {
    return "Platform is under maintenance. All features are temporarily unavailable.";
  }

  if (status.readOnlyMode) {
    return "Platform is in read-only mode. You can view content but cannot make changes.";
  }

  if (!status.aiExecutionEnabled) {
    return "AI features are temporarily unavailable. Other features are working normally.";
  }

  return "All systems operational.";
}

/**
 * Sanitize error for logging (remove sensitive data)
 */
export function sanitizeErrorForLogging(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      // Don't include stack trace in production logs sent to external services
      ...(process.env.NODE_ENV !== "production" && { stack: error.stack }),
    };
  }

  return {
    error: String(error),
  };
}
