// convex/referral/credits.ts
// Pending credit hold/release logic. Credits are held until all conditions are met.

import { v } from "convex/values";
import { internalMutation, mutation, query } from "../_generated/server";
import { internal } from "../_generated/api";
import { requireAdminRole } from "../adminAuditLog";

/**
 * Hold referral credits in pending state.
 * Called from runSignupChecks when a referral passes initial checks.
 * Account age gate and AI interaction are verified later by the hourly cron.
 */
export const holdReferralCredits = internalMutation({
  args: {
    referralEventId: v.id("referralEvents"),
    referrerId: v.id("users"),
    referredId: v.id("users"),
    referrerCredits: v.number(),
    referredCredits: v.number(),
  },
  handler: async (ctx, args) => {
    // Idempotency: don't double-hold for the same referral event
    const existing = await ctx.db
      .query("pendingCredits")
      .withIndex("by_referralEvent", (q) => q.eq("referralEventId", args.referralEventId))
      .first();

    if (existing) {
      return { held: false, reason: "already_held", pendingCreditId: existing._id };
    }

    const now = Date.now();

    const pendingCreditId = await ctx.db.insert("pendingCredits", {
      referralEventId: args.referralEventId,
      referrerId: args.referrerId,
      referredId: args.referredId,
      referrerCredits: args.referrerCredits,
      referredCredits: args.referredCredits,
      status: "pending",
      heldAt: now,
      releaseChecks: {
        emailVerified: false,
        accountAge24h: false,
        hasAiInteraction: false,
        noActiveFlags: true,
      },
      createdAt: now,
      updatedAt: now,
    });

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.credits_held",
      pendingCreditId,
      referrerId: args.referrerId,
      referredId: args.referredId,
      referrerCredits: args.referrerCredits,
      referredCredits: args.referredCredits,
    }));

    return { held: true, pendingCreditId };
  },
});

/**
 * Release a specific pending credit record.
 * Called from approveReferralFlag (admin manual approval) or reviewPendingCredits (cron).
 * Applies credits to both referrer and referred user via the users table bonus grants.
 */
export const releasePendingCredit = internalMutation({
  args: {
    pendingCreditId: v.id("pendingCredits"),
  },
  handler: async (ctx, args) => {
    const record = await ctx.db.get(args.pendingCreditId);
    if (!record) {
      throw new Error(`PendingCredit not found: ${args.pendingCreditId}`);
    }
    if (record.status !== "pending") {
      return { released: false, reason: `already_${record.status}` };
    }

    const now = Date.now();

    // Apply bonus credits to referrer
    await applyBonusCreditsToUser(ctx, record.referrerId, record.referrerCredits, "referral");

    // Apply bonus credits to referred user
    await applyBonusCreditsToUser(ctx, record.referredId, record.referredCredits, "referral");

    await ctx.db.patch(args.pendingCreditId, {
      status: "released",
      releasedAt: now,
      releaseChecks: {
        emailVerified: true,
        accountAge24h: true,
        hasAiInteraction: true,
        noActiveFlags: true,
      },
      updatedAt: now,
    });

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.credits_released",
      pendingCreditId: args.pendingCreditId,
      referrerId: record.referrerId,
      referredId: record.referredId,
      referrerCredits: record.referrerCredits,
      referredCredits: record.referredCredits,
    }));

    return { released: true };
  },
});

/**
 * Hourly cron job: review all pending credits and release eligible ones.
 * Checks: account age ≥ 24h, at least one AI interaction, no active flags.
 */
export const reviewPendingCredits = internalMutation({
  args: {},
  handler: async (ctx) => {
    const pendingRecords = await ctx.db
      .query("pendingCredits")
      .withIndex("by_status_createdAt", (q) => q.eq("status", "pending"))
      .collect();

    let released = 0;
    let skipped = 0;
    let forfeited = 0;
    const now = Date.now();

    for (const record of pendingRecords) {
      try {
        // Check account age gate and AI interaction
        const ageCheck = await ctx.runQuery(
          internal.referral.checks.checkAccountAgeGate,
          { referredId: record.referredId }
        );

        if (!ageCheck.eligible) {
          skipped++;
          continue;
        }

        // Check no active flags
        const activeFlag = await ctx.runQuery(
          internal.referral.checks.hasActiveFlags,
          { referralEventId: record.referralEventId }
        );

        if (activeFlag) {
          // Update release checks to reflect flag status
          await ctx.db.patch(record._id, {
            releaseChecks: {
              ...record.releaseChecks,
              noActiveFlags: false,
            },
            updatedAt: now,
          });
          skipped++;
          continue;
        }

        // Check referrer is not banned or paused
        const referrer = await ctx.db.get(record.referrerId);
        if (referrer?.referralBanned) {
          await ctx.db.patch(record._id, {
            status: "forfeited",
            forfeitedAt: now,
            forfeitReason: "referral_banned",
            updatedAt: now,
          });
          forfeited++;
          continue;
        }

        // All checks passed — release credits
        await ctx.runMutation(internal.referral.credits.releasePendingCredit, {
          pendingCreditId: record._id,
        });
        released++;
      } catch (err) {
        console.error(JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "ERROR",
          event: "referral.cron_review_error",
          pendingCreditId: record._id,
          error: err instanceof Error ? err.message : String(err),
        }));
        skipped++;
      }
    }

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.cron_review_complete",
      total: pendingRecords.length,
      released,
      skipped,
      forfeited,
    }));

    return { total: pendingRecords.length, released, skipped, forfeited };
  },
});

/**
 * Admin query: list pending credits with enriched user info.
 */
export const listPendingCredits = query({
  args: {
    status: v.optional(v.union(
      v.literal("pending"),
      v.literal("released"),
      v.literal("forfeited"),
    )),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const limit = Math.min(args.limit ?? 50, 200);

    let creditsQuery;
    if (args.status) {
      creditsQuery = ctx.db
        .query("pendingCredits")
        .withIndex("by_status_createdAt", (q) => q.eq("status", args.status!))
        .order("desc");
    } else {
      creditsQuery = ctx.db.query("pendingCredits").order("desc");
    }

    const records = await creditsQuery.take(limit);

    const enriched = await Promise.all(
      records.map(async (r) => {
        const referrer = await ctx.db.get(r.referrerId);
        const referred = await ctx.db.get(r.referredId);
        return {
          ...r,
          referrerEmail: referrer?.email ?? null,
          referredEmail: referred?.email ?? null,
        };
      })
    );

    return enriched;
  },
});

// ---------------------------------------------------------------------------
// Internal helper: apply bonus credits to a user's onboardingData credit bucket.
// This mirrors the pattern in referral-credit-module.ts but writes directly to Convex.
// ---------------------------------------------------------------------------

async function applyBonusCreditsToUser(
  ctx: any,
  userId: any,
  amount: number,
  source: string
): Promise<void> {
  const user = await ctx.db.get(userId);
  if (!user) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "referral.apply_credits.user_not_found",
      userId,
    }));
    return;
  }

  const now = Date.now();
  const BONUS_EXPIRY_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
  const expiresAt = now + BONUS_EXPIRY_MS;

  // Read existing credit bucket from onboardingData or initialise
  const existingData = (user.onboardingData as Record<string, unknown> | undefined) ?? {};
  const existingBucket = (existingData.creditBucket as Record<string, unknown> | undefined) ?? {};
  const existingGrants = (existingBucket.bonusGrants as unknown[]) ?? [];

  const newGrant = {
    id: `grant_${now}_${Math.random().toString(36).slice(2, 9)}`,
    source,
    amount,
    remaining: amount,
    awardedAt: now,
    expiresAt,
  };

  const updatedGrants = [...existingGrants, newGrant];
  const bonusCredits = updatedGrants.reduce(
    (sum: number, g: any) => sum + Math.max(0, g.remaining ?? 0),
    0
  );

  await ctx.db.patch(userId, {
    onboardingData: {
      ...existingData,
      creditBucket: {
        ...existingBucket,
        bonusCredits,
        bonusGrants: updatedGrants,
      },
    },
    updatedAt: now,
  });
}
