/**
 * Emergency Controls & Kill-Switch
 * 
 * Global emergency controls to freeze platform instantly without redeploy.
 * Admin-only access enforced.
 */

import { isFeatureEnabled } from "@/lib/feature-flags";
import { Logger } from "@/lib/observability/logger";

export class EmergencyError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "EmergencyError";
  }
}

/**
 * Check if platform is in emergency mode (global kill-switch)
 */
export async function isPlatformFrozen(): Promise<boolean> {
  return !(await isFeatureEnabled("platform_enabled", {
    environment: (process.env.NODE_ENV || "production") as "development" | "staging" | "production",
  }));
}

/**
 * Check if AI execution is enabled
 */
export async function isAiExecutionEnabled(): Promise<boolean> {
  return await isFeatureEnabled("ai_execution_enabled", {
    environment: (process.env.NODE_ENV || "production") as "development" | "staging" | "production",
  });
}

/**
 * Check if a specific provider is enabled
 */
export async function isProviderEnabled(providerId: string): Promise<boolean> {
  return await isFeatureEnabled(`provider_${providerId}_enabled`, {
    environment: (process.env.NODE_ENV || "production") as "development" | "staging" | "production",
  });
}

/**
 * Check if platform is in read-only mode
 */
export async function isReadOnlyMode(): Promise<boolean> {
  return await isFeatureEnabled("read_only_mode", {
    environment: (process.env.NODE_ENV || "production") as "development" | "staging" | "production",
  });
}

/**
 * Assert platform is not frozen
 */
export async function assertPlatformNotFrozen(logger?: Logger): Promise<void> {
  if (await isPlatformFrozen()) {
    logger?.warn("Platform is frozen - blocking request");
    throw new EmergencyError(
      "PLATFORM_FROZEN",
      "The platform is temporarily unavailable for maintenance. Please try again in a few minutes."
    );
  }
}

/**
 * Assert AI execution is enabled
 */
export async function assertAiExecutionEnabled(logger?: Logger): Promise<void> {
  if (!(await isAiExecutionEnabled())) {
    logger?.warn("AI execution is disabled - blocking request");
    throw new EmergencyError(
      "AI_DISABLED",
      "AI features are temporarily unavailable. Please try again later."
    );
  }
}

/**
 * Assert provider is enabled
 */
export async function assertProviderEnabled(
  providerId: string,
  logger?: Logger
): Promise<void> {
  if (!(await isProviderEnabled(providerId))) {
    logger?.warn("Provider is disabled", { providerId });
    throw new EmergencyError(
      "PROVIDER_DISABLED",
      "This AI service is temporarily unavailable. Please try again later."
    );
  }
}

/**
 * Assert not in read-only mode
 */
export async function assertNotReadOnly(logger?: Logger): Promise<void> {
  if (await isReadOnlyMode()) {
    logger?.warn("Platform is in read-only mode - blocking write operation");
    throw new EmergencyError(
      "READ_ONLY_MODE",
      "The platform is currently in read-only mode. Write operations are temporarily disabled."
    );
  }
}

/**
 * Get emergency status for admin dashboard
 */
export async function getEmergencyStatus(): Promise<{
  platformFrozen: boolean;
  aiExecutionEnabled: boolean;
  readOnlyMode: boolean;
}> {
  return {
    platformFrozen: await isPlatformFrozen(),
    aiExecutionEnabled: await isAiExecutionEnabled(),
    readOnlyMode: await isReadOnlyMode(),
  };
}

/**
 * User-facing error messages for emergency states
 */
export function getEmergencyMessage(code: string): string {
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
