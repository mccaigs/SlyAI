/**
 * Environment Safety Enforcement
 * 
 * Strict environment separation and production safety checks.
 * Prevents dangerous operations in production.
 */

export type Environment = "development" | "staging" | "production";

/**
 * Get current environment with validation
 */
export function getEnvironment(): Environment {
  const env = process.env.NODE_ENV?.toLowerCase();
  
  if (env === "production") return "production";
  if (env === "staging") return "staging";
  return "development";
}

/**
 * Check if running in production
 */
export function isProduction(): boolean {
  return getEnvironment() === "production";
}

/**
 * Check if running in development
 */
export function isDevelopment(): boolean {
  return getEnvironment() === "development";
}

/**
 * Check if running in staging
 */
export function isStaging(): boolean {
  return getEnvironment() === "staging";
}

/**
 * Validate production environment configuration
 * Throws if production environment is misconfigured
 */
export function validateProductionConfig(): void {
  if (!isProduction()) {
    return; // Only validate in production
  }

  const errors: string[] = [];

  // Check required environment variables
  if (!process.env.DATABASE_URL) {
    errors.push("DATABASE_URL is required in production");
  }

  if (!process.env.NEXTAUTH_SECRET) {
    errors.push("NEXTAUTH_SECRET is required in production");
  }

  if (!process.env.ENCRYPTION_MASTER_KEY) {
    errors.push("ENCRYPTION_MASTER_KEY is required in production");
  }

  if (!process.env.NEXTAUTH_URL) {
    errors.push("NEXTAUTH_URL is required in production");
  }

  // Check for dangerous development settings
  if (process.env.DATABASE_URL?.includes("localhost")) {
    errors.push("DATABASE_URL cannot point to localhost in production");
  }

  if (process.env.NEXTAUTH_URL?.includes("localhost")) {
    errors.push("NEXTAUTH_URL cannot point to localhost in production");
  }

  // Check encryption key length
  if (process.env.ENCRYPTION_MASTER_KEY && process.env.ENCRYPTION_MASTER_KEY.length !== 64) {
    errors.push("ENCRYPTION_MASTER_KEY must be 32 bytes (64 hex characters) in production");
  }

  // Ensure no debug flags
  if (process.env.DEBUG === "true" || process.env.DEBUG === "1") {
    errors.push("DEBUG mode must be disabled in production");
  }

  if (errors.length > 0) {
    throw new Error(
      `Production configuration validation failed:\n${errors.map(e => `  - ${e}`).join("\n")}`
    );
  }
}

/**
 * Block dangerous operations in production
 */
export function assertNotProduction(operation: string): void {
  if (isProduction()) {
    throw new Error(
      `Operation "${operation}" is not allowed in production environment. ` +
      `This operation can only be performed in development or staging.`
    );
  }
}

/**
 * Require production environment
 */
export function assertProduction(operation: string): void {
  if (!isProduction()) {
    throw new Error(
      `Operation "${operation}" can only be performed in production environment.`
    );
  }
}

/**
 * Get safe log level for environment
 */
export function getLogLevel(): "debug" | "info" | "warn" | "error" {
  switch (getEnvironment()) {
    case "development":
      return "debug";
    case "staging":
      return "info";
    case "production":
      return "warn";
  }
}

/**
 * Check if debug logging is enabled
 */
export function isDebugEnabled(): boolean {
  return !isProduction() && process.env.DEBUG !== "false";
}

/**
 * Validate environment on module load (production only)
 */
if (isProduction()) {
  try {
    validateProductionConfig();
  } catch (error) {
    console.error("FATAL: Production configuration validation failed");
    console.error(error);
    process.exit(1);
  }
}
