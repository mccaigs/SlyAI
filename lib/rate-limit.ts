/**
 * Rate Limiting & Abuse Protection
 * 
 * Server-side rate limiting per user, IP, and plan.
 * Prevents abuse and protects against credit drain and provider crashes.
 */

import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";

export class RateLimitError extends Error {
  constructor(
    public readonly retryAfter: number, // seconds
    message: string
  ) {
    super(message);
    this.name = "RateLimitError";
  }
}

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number; // time window in milliseconds
}

// Rate limit configurations by plan
const PLAN_LIMITS: Record<string, RateLimitConfig> = {
  free: {
    maxRequests: 10,
    windowMs: 60 * 1000, // 10 requests per minute
  },
  basic: {
    maxRequests: 30,
    windowMs: 60 * 1000, // 30 requests per minute
  },
  premium: {
    maxRequests: 100,
    windowMs: 60 * 1000, // 100 requests per minute
  },
  enterprise: {
    maxRequests: 500,
    windowMs: 60 * 1000, // 500 requests per minute
  },
};

// Stricter limits for auth endpoints
const AUTH_LIMITS: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 60 * 1000, // 5 requests per minute
};

// IP-based limits (global)
const IP_LIMITS: RateLimitConfig = {
  maxRequests: 100,
  windowMs: 60 * 1000, // 100 requests per minute per IP
};

// AI execution limits (stricter)
const AI_EXECUTION_LIMITS: Record<string, RateLimitConfig> = {
  free: {
    maxRequests: 5,
    windowMs: 60 * 1000, // 5 AI requests per minute
  },
  basic: {
    maxRequests: 15,
    windowMs: 60 * 1000, // 15 AI requests per minute
  },
  premium: {
    maxRequests: 50,
    windowMs: 60 * 1000, // 50 AI requests per minute
  },
  enterprise: {
    maxRequests: 200,
    windowMs: 60 * 1000, // 200 AI requests per minute
  },
};

/**
 * In-memory rate limit store (use Redis in production)
 */
class RateLimitStore {
  private store = new Map<string, { count: number; resetAt: number }>();

  get(key: string): { count: number; resetAt: number } | undefined {
    const entry = this.store.get(key);
    if (entry && entry.resetAt < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  increment(key: string, windowMs: number): { count: number; resetAt: number } {
    const existing = this.get(key);
    if (existing) {
      existing.count++;
      this.store.set(key, existing);
      return existing;
    }

    const entry = { count: 1, resetAt: Date.now() + windowMs };
    this.store.set(key, entry);
    return entry;
  }

  // Cleanup old entries periodically
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt < now) {
        this.store.delete(key);
      }
    }
  }
}

const rateLimitStore = new RateLimitStore();

// Cleanup every 5 minutes
setInterval(() => rateLimitStore.cleanup(), 5 * 60 * 1000);

/**
 * Check rate limit for a key
 */
function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  logger?: Logger
): void {
  const entry = rateLimitStore.increment(key, config.windowMs);

  if (entry.count > config.maxRequests) {
    const retryAfter = Math.ceil((entry.resetAt - Date.now()) / 1000);
    logger?.warn("Rate limit exceeded", { key, count: entry.count, retryAfter });
    throw new RateLimitError(
      retryAfter,
      `Rate limit exceeded. Please try again in ${retryAfter} seconds.`
    );
  }
}

/**
 * Check user rate limit based on plan
 */
export async function checkUserRateLimit(
  userId: string,
  logger?: Logger
): Promise<void> {
  // Get user's plan
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const config = PLAN_LIMITS[plan] || PLAN_LIMITS.free;

  checkRateLimit(`user:${userId}`, config, logger);
}

/**
 * Check IP rate limit
 */
export function checkIpRateLimit(ip: string, logger?: Logger): void {
  checkRateLimit(`ip:${ip}`, IP_LIMITS, logger);
}

/**
 * Check auth endpoint rate limit (stricter)
 */
export function checkAuthRateLimit(identifier: string, logger?: Logger): void {
  checkRateLimit(`auth:${identifier}`, AUTH_LIMITS, logger);
}

/**
 * Check AI execution rate limit (stricter than general limits)
 */
export async function checkAiExecutionRateLimit(
  userId: string,
  logger?: Logger
): Promise<void> {
  // Get user's plan
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const config = AI_EXECUTION_LIMITS[plan] || AI_EXECUTION_LIMITS.free;

  checkRateLimit(`ai:${userId}`, config, logger);
}

/**
 * Check combined rate limits (user + IP)
 */
export async function checkCombinedRateLimits(
  userId: string,
  ip: string,
  logger?: Logger
): Promise<void> {
  // Check IP first (cheaper)
  checkIpRateLimit(ip, logger);
  
  // Then check user-specific limits
  await checkUserRateLimit(userId, logger);
}

/**
 * Get rate limit status for user (for API headers)
 */
export async function getRateLimitStatus(userId: string): Promise<{
  limit: number;
  remaining: number;
  resetAt: number;
}> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const config = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const key = `user:${userId}`;
  const entry = rateLimitStore.get(key);

  if (!entry) {
    return {
      limit: config.maxRequests,
      remaining: config.maxRequests,
      resetAt: Date.now() + config.windowMs,
    };
  }

  return {
    limit: config.maxRequests,
    remaining: Math.max(0, config.maxRequests - entry.count),
    resetAt: entry.resetAt,
  };
}

/**
 * User-facing error message for rate limits
 */
export function getRateLimitMessage(error: RateLimitError): string {
  return `You've made too many requests. Please wait ${error.retryAfter} seconds before trying again.`;
}
