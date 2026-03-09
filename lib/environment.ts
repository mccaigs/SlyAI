/**
 * Environment Safety Enforcement
 * 
 * Strict environment separation and production safety checks.
 * Prevents dangerous operations in production.
 */

export type Environment = "development" | "staging" | "production";

const ENCRYPTION_ENV_KEY = "ENCRYPTION_KEY";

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
 * Get encryption key for secret encryption/decryption operations.
 * Throws a clear runtime error if the key is missing.
 */
export function getEncryptionKey(): string {
  const key = process.env[ENCRYPTION_ENV_KEY];
  if (!key) {
    throw new Error(`${ENCRYPTION_ENV_KEY} is required for encryption/decryption operations`);
  }
  return key;
}

function isValidBase64Key(value: string): boolean {
  try {
    return Buffer.from(value, "base64").length === 32;
  } catch {
    return false;
  }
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

  if (!process.env[ENCRYPTION_ENV_KEY]) {
    errors.push(`${ENCRYPTION_ENV_KEY} is required in production`);
  }

  // Check for dangerous development settings
  if (process.env.DATABASE_URL?.includes("localhost")) {
    errors.push("DATABASE_URL cannot point to localhost in production");
  }

  // Check encryption key length
  if (process.env[ENCRYPTION_ENV_KEY] && !isValidBase64Key(process.env[ENCRYPTION_ENV_KEY]!)) {
    errors.push(`${ENCRYPTION_ENV_KEY} must be a base64-encoded 32-byte key in production`);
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
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "FATAL",
      event: "production_config_validation_failed",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    process.exit(1);
  }
}
