/**
 * Cost & Spend Guardrails
 * 
 * Hard spend caps to prevent cost overruns.
 * Fails safely when caps are hit - no silent overruns.
 */

import { prisma } from "@/lib/prisma";
import { Decimal } from "@prisma/client/runtime/library";
import { Logger } from "@/lib/observability/logger";

export class SpendLimitError extends Error {
  constructor(
    public readonly limitType: "daily" | "monthly" | "global",
    public readonly currentSpend: number,
    public readonly limit: number,
    message: string
  ) {
    super(message);
    this.name = "SpendLimitError";
  }
}

// Global emergency spend ceiling (platform-wide)
const GLOBAL_DAILY_CEILING_USD = parseFloat(
  process.env.GLOBAL_DAILY_SPEND_CEILING || "1000"
);

// Daily spend caps per plan (USD)
const DAILY_SPEND_CAPS: Record<string, number> = {
  free: 0.50,      // $0.50/day
  basic: 2.00,     // $2/day
  premium: 10.00,  // $10/day
  enterprise: 50.00, // $50/day
};

// Monthly spend caps per plan (USD)
const MONTHLY_SPEND_CAPS: Record<string, number> = {
  free: 5.00,       // $5/month
  basic: 50.00,     // $50/month
  premium: 250.00,  // $250/month
  enterprise: 1500.00, // $1500/month
};

/**
 * Check if user has exceeded daily spend cap
 */
export async function checkDailySpendCap(
  userId: string,
  estimatedCostUsd: number,
  logger?: Logger
): Promise<void> {
  // Get user's plan
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const dailyCap = DAILY_SPEND_CAPS[plan] || DAILY_SPEND_CAPS.free;

  // Get today's spend
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todaySpend = await prisma.usageLog.aggregate({
    where: {
      userId,
      createdAt: { gte: today },
    },
    _sum: { costUsd: true },
  });

  const currentSpend = Number(todaySpend._sum.costUsd || 0);
  const projectedSpend = currentSpend + estimatedCostUsd;

  if (projectedSpend > dailyCap) {
    logger?.warn("Daily spend cap exceeded", {
      userId,
      plan,
      currentSpend,
      estimatedCost: estimatedCostUsd,
      dailyCap,
    });

    throw new SpendLimitError(
      "daily",
      currentSpend,
      dailyCap,
      `You've reached your daily AI usage limit ($${dailyCap.toFixed(2)}). Your limit will reset tomorrow.`
    );
  }
}

/**
 * Check if user has exceeded monthly spend cap
 */
export async function checkMonthlySpendCap(
  userId: string,
  estimatedCostUsd: number,
  logger?: Logger
): Promise<void> {
  // Get user's plan
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const monthlyCap = MONTHLY_SPEND_CAPS[plan] || MONTHLY_SPEND_CAPS.free;

  // Get this month's spend
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthSpend = await prisma.usageLog.aggregate({
    where: {
      userId,
      createdAt: { gte: monthStart },
    },
    _sum: { costUsd: true },
  });

  const currentSpend = Number(monthSpend._sum.costUsd || 0);
  const projectedSpend = currentSpend + estimatedCostUsd;

  if (projectedSpend > monthlyCap) {
    logger?.warn("Monthly spend cap exceeded", {
      userId,
      plan,
      currentSpend,
      estimatedCost: estimatedCostUsd,
      monthlyCap,
    });

    throw new SpendLimitError(
      "monthly",
      currentSpend,
      monthlyCap,
      `You've reached your monthly AI usage limit ($${monthlyCap.toFixed(2)}). Upgrade your plan for more usage.`
    );
  }
}

/**
 * Check global platform spend ceiling
 */
export async function checkGlobalSpendCeiling(
  estimatedCostUsd: number,
  logger?: Logger
): Promise<void> {
  // Get today's global spend
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todaySpend = await prisma.usageLog.aggregate({
    where: {
      createdAt: { gte: today },
    },
    _sum: { costUsd: true },
  });

  const currentSpend = Number(todaySpend._sum.costUsd || 0);
  const projectedSpend = currentSpend + estimatedCostUsd;

  if (projectedSpend > GLOBAL_DAILY_CEILING_USD) {
    logger?.error("CRITICAL: Global daily spend ceiling exceeded", {
      currentSpend,
      estimatedCost: estimatedCostUsd,
      ceiling: GLOBAL_DAILY_CEILING_USD,
    });

    throw new SpendLimitError(
      "global",
      currentSpend,
      GLOBAL_DAILY_CEILING_USD,
      "AI services are temporarily unavailable due to high demand. Please try again later."
    );
  }
}

/**
 * Check all spend caps before AI execution
 */
export async function enforceSpendLimits(
  userId: string,
  estimatedCostUsd: number,
  logger?: Logger
): Promise<void> {
  // Check in order of severity (global first, then user-specific)
  await checkGlobalSpendCeiling(estimatedCostUsd, logger);
  await checkDailySpendCap(userId, estimatedCostUsd, logger);
  await checkMonthlySpendCap(userId, estimatedCostUsd, logger);
}

/**
 * Get user's spend status
 */
export async function getUserSpendStatus(userId: string): Promise<{
  daily: {
    spent: number;
    limit: number;
    remaining: number;
    percentUsed: number;
  };
  monthly: {
    spent: number;
    limit: number;
    remaining: number;
    percentUsed: number;
  };
}> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = subscription?.plan || "free";
  const dailyCap = DAILY_SPEND_CAPS[plan] || DAILY_SPEND_CAPS.free;
  const monthlyCap = MONTHLY_SPEND_CAPS[plan] || MONTHLY_SPEND_CAPS.free;

  // Get today's spend
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todaySpend = await prisma.usageLog.aggregate({
    where: {
      userId,
      createdAt: { gte: today },
    },
    _sum: { costUsd: true },
  });

  const dailySpent = Number(todaySpend._sum.costUsd || 0);

  // Get this month's spend
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthSpend = await prisma.usageLog.aggregate({
    where: {
      userId,
      createdAt: { gte: monthStart },
    },
    _sum: { costUsd: true },
  });

  const monthlySpent = Number(monthSpend._sum.costUsd || 0);

  return {
    daily: {
      spent: dailySpent,
      limit: dailyCap,
      remaining: Math.max(0, dailyCap - dailySpent),
      percentUsed: (dailySpent / dailyCap) * 100,
    },
    monthly: {
      spent: monthlySpent,
      limit: monthlyCap,
      remaining: Math.max(0, monthlyCap - monthlySpent),
      percentUsed: (monthlySpent / monthlyCap) * 100,
    },
  };
}

/**
 * Get global spend status (admin only)
 */
export async function getGlobalSpendStatus(): Promise<{
  dailySpent: number;
  dailyCeiling: number;
  percentUsed: number;
  isNearLimit: boolean;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todaySpend = await prisma.usageLog.aggregate({
    where: {
      createdAt: { gte: today },
    },
    _sum: { costUsd: true },
  });

  const dailySpent = Number(todaySpend._sum.costUsd || 0);
  const percentUsed = (dailySpent / GLOBAL_DAILY_CEILING_USD) * 100;

  return {
    dailySpent,
    dailyCeiling: GLOBAL_DAILY_CEILING_USD,
    percentUsed,
    isNearLimit: percentUsed > 80, // Alert if over 80%
  };
}

/**
 * User-facing error message for spend limits
 */
export function getSpendLimitMessage(error: SpendLimitError): string {
  switch (error.limitType) {
    case "daily":
      return `You've reached your daily AI usage limit. Your limit will reset tomorrow. Current usage: $${error.currentSpend.toFixed(2)} of $${error.limit.toFixed(2)}.`;
    case "monthly":
      return `You've reached your monthly AI usage limit. Upgrade your plan for more usage. Current usage: $${error.currentSpend.toFixed(2)} of $${error.limit.toFixed(2)}.`;
    case "global":
      return "AI services are temporarily unavailable due to high demand. Please try again in a few minutes.";
    default:
      return "You've reached your AI usage limit. Please try again later or upgrade your plan.";
  }
}
