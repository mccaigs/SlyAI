/**
 * Subscription helpers
 *
 * Utilities for checking user subscription status and plan limits.
 */

import { prisma } from "./prisma";
import { generateId } from "./id-utils";
import type { SubscriptionPlan } from "./ai/models";

export interface UserSubscription {
  plan: SubscriptionPlan;
  status: string;
  searchCreditsUsed: number;
  searchCreditsLimit: number;
  canUseSearch: boolean;
  stripeSubscriptionId?: string | null;
  stripeCurrentPeriodEnd?: Date | null;
  stripeCustomerId?: string | null;
}

export const PLANS = {
  basic: {
    priceId: process.env.STRIPE_PRICE_BASIC,
    credits: 50,
  },
  pro: {
    priceId: process.env.STRIPE_PRICE_PRO,
    credits: 200,
  },
  elite: {
    priceId: process.env.STRIPE_PRICE_ELITE,
    credits: 500,
  },
  vip: {
    priceId: process.env.STRIPE_PRICE_VIP,
    credits: 1000,
  },
  max: {
    priceId: process.env.STRIPE_PRICE_MAX,
    credits: 999999,
  },
};

/**
 * Plan limits configuration
 */
export const PLAN_LIMITS: Record<SubscriptionPlan, {
  searchCredits: number;
  resetPeriod: "daily" | "monthly";
  maxFileSize: number; // in MB
  maxFilesPerMonth: number;
}> = {
  free: {
    searchCredits: 0, // No credits for free/unsubscribed users
    resetPeriod: "daily",
    maxFileSize: 5,
    maxFilesPerMonth: 0,
  },
  basic: {
    searchCredits: 50,
    resetPeriod: "monthly",
    maxFileSize: 10,
    maxFilesPerMonth: 50,
  },
  pro: {
    searchCredits: 200,
    resetPeriod: "monthly",
    maxFileSize: 25,
    maxFilesPerMonth: 200,
  },
  elite: {
    searchCredits: 500,
    resetPeriod: "monthly",
    maxFileSize: 50,
    maxFilesPerMonth: 500,
  },
  vip: {
    searchCredits: 1000,
    resetPeriod: "monthly",
    maxFileSize: 100,
    maxFilesPerMonth: 1000,
  },
  max: {
    searchCredits: 999999, // "Unlimited" (fair use)
    resetPeriod: "monthly",
    maxFileSize: 200,
    maxFilesPerMonth: 999999,
  },
};

/**
 * Get a user's subscription details
 * Returns restricted free plan defaults if no active subscription exists
 */
export async function getUserSubscription(userId: string): Promise<UserSubscription> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
  });

  if (!subscription) {
    return {
      plan: "free",
      status: "none",
      searchCreditsUsed: 0,
      searchCreditsLimit: 0,
      canUseSearch: false,
      stripeSubscriptionId: null,
      stripeCurrentPeriodEnd: null,
      stripeCustomerId: null,
    };
  }

  // Check if credits need to be reset
  const now = new Date();
  const lastReset = subscription.lastCreditReset;
  const plan = subscription.plan as SubscriptionPlan;

  // Free plan resets daily, paid plans reset monthly
  const shouldReset = plan === "free"
    ? now.toDateString() !== lastReset.toDateString()
    : now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear();

  if (shouldReset) {
    // Reset credits
    await prisma.subscription.update({
      where: { userId },
      data: {
        searchCreditsUsed: 0,
        lastCreditReset: now,
      },
    });

    return {
      plan,
      status: subscription.status,
      searchCreditsUsed: 0,
      searchCreditsLimit: subscription.searchCreditsLimit,
      canUseSearch: subscription.status === "active",
      stripeSubscriptionId: subscription.stripeSubscriptionId,
      stripeCurrentPeriodEnd: subscription.currentPeriodEnd,
      stripeCustomerId: subscription.stripeCustomerId,
    };
  }

  return {
    plan,
    status: subscription.status,
    searchCreditsUsed: subscription.searchCreditsUsed,
    searchCreditsLimit: subscription.searchCreditsLimit,
    canUseSearch:
      subscription.status === "active" &&
      subscription.searchCreditsUsed < subscription.searchCreditsLimit,
    stripeSubscriptionId: subscription.stripeSubscriptionId,
    stripeCurrentPeriodEnd: subscription.currentPeriodEnd,
    stripeCustomerId: subscription.stripeCustomerId,
  };
}

/**
 * Get a user's plan by email (for use in API routes with session)
 */
export async function getUserPlanByEmail(email: string): Promise<SubscriptionPlan> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { Subscription: true },
  });

  if (!user?.Subscription || user.Subscription.status !== "active") {
    return "free";
  }

  return user.Subscription.plan as SubscriptionPlan;
}

/**
 * Force a check for active subscription.
 * Returns true if active, false otherwise.
 */
export async function requireActiveSubscription(userId: string): Promise<boolean> {
  const sub = await getUserSubscription(userId);
  return sub.status === "active";
}

/**
 * Increment search credits used
 */
export async function incrementSearchCredits(userId: string): Promise<void> {
  const sub = await getUserSubscription(userId);
  if (sub.plan === "free") return; // Don't track credits for free/unsubscribed (blocked anyway)

  await prisma.subscription.update({
    where: { userId },
    data: {
      searchCreditsUsed: { increment: 1 },
    },
  });
}

/**
 * Ensure a user has a subscription record
 * For new users, this won't give them a free plan anymore, just a placeholder if needed.
 * But actually we probably don't need to create a record until they pay.
 * Keeping this for compatibility but it will default to 'free' which is now restricted.
 */
export async function ensureSubscription(userId: string): Promise<void> {
  await prisma.subscription.upsert({
    where: { userId },
    update: {},
    create: {
      id: generateId(),
      userId,
      plan: "free",
      searchCreditsLimit: 0,
      updatedAt: new Date(),
    },
  });
}
