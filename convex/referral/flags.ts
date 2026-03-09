// convex/referral/flags.ts
// Flagged referral CRUD and admin review queue.

import { v } from "convex/values";
import { internalMutation, mutation, query } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Create a referral flag for admin review.
 * Called internally from runSignupChecks.
 */
export const createReferralFlag = internalMutation({
  args: {
    referralEventId: v.id("referralEvents"),
    referrerId: v.optional(v.id("users")),
    referredId: v.optional(v.id("users")),
    reasonCodes: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const flagId = await ctx.db.insert("referralFlags", {
      referralEventId: args.referralEventId,
      referrerId: args.referrerId,
      referredId: args.referredId,
      reasonCodes: args.reasonCodes,
      status: "pending_review",
      createdAt: now,
      updatedAt: now,
    });

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "WARN",
      event: "referral.flag_created",
      flagId,
      referralEventId: args.referralEventId,
      reasonCodes: args.reasonCodes,
    }));

    return flagId;
  },
});

/**
 * Admin: list all referral flags with optional status filter.
 */
export const listReferralFlags = query({
  args: {
    status: v.optional(v.union(
      v.literal("pending_review"),
      v.literal("approved"),
      v.literal("rejected"),
    )),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const limit = Math.min(args.limit ?? 50, 200);

    let flagsQuery;
    if (args.status) {
      flagsQuery = ctx.db
        .query("referralFlags")
        .withIndex("by_status_createdAt", (q) => q.eq("status", args.status!))
        .order("desc");
    } else {
      flagsQuery = ctx.db
        .query("referralFlags")
        .order("desc");
    }

    const flags = await flagsQuery.take(limit);

    // Enrich with user emails for display
    const enriched = await Promise.all(
      flags.map(async (flag) => {
        const referrer = flag.referrerId ? await ctx.db.get(flag.referrerId) : null;
        const referred = flag.referredId ? await ctx.db.get(flag.referredId) : null;
        const event = await ctx.db.get(flag.referralEventId);
        return {
          ...flag,
          referrerEmail: referrer?.email ?? null,
          referredEmail: referred?.email ?? null,
          referralCode: event?.referralCode ?? null,
          signals: event?.signals ?? null,
        };
      })
    );

    return enriched;
  },
});

/**
 * Admin: approve a flagged referral — releases pending credits.
 */
export const approveReferralFlag = mutation({
  args: {
    flagId: v.id("referralFlags"),
    reviewNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const flag = await ctx.db.get(args.flagId);
    if (!flag) {
      throw new Error(`Flag not found: ${args.flagId}`);
    }
    if (flag.status !== "pending_review") {
      throw new Error(`Flag is already ${flag.status}`);
    }

    const now = Date.now();

    await ctx.db.patch(args.flagId, {
      status: "approved",
      reviewedBy: admin.userId,
      reviewedAt: now,
      reviewNote: args.reviewNote,
      updatedAt: now,
    });

    // Update the referral event status to passed
    await ctx.db.patch(flag.referralEventId, {
      status: "passed",
      updatedAt: now,
    });

    // Release pending credits for this referral event
    const pendingCredit = await ctx.db
      .query("pendingCredits")
      .withIndex("by_referralEvent", (q) => q.eq("referralEventId", flag.referralEventId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .first();

    if (pendingCredit) {
      await ctx.runMutation(internal.referral.credits.releasePendingCredit, {
        pendingCreditId: pendingCredit._id,
      });
    }

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.flag_approved",
      flagId: args.flagId,
      adminId: admin.userId,
    }));

    return { success: true };
  },
});

/**
 * Admin: reject a flagged referral — forfeits pending credits.
 */
export const rejectReferralFlag = mutation({
  args: {
    flagId: v.id("referralFlags"),
    reviewNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const flag = await ctx.db.get(args.flagId);
    if (!flag) {
      throw new Error(`Flag not found: ${args.flagId}`);
    }
    if (flag.status !== "pending_review") {
      throw new Error(`Flag is already ${flag.status}`);
    }

    const now = Date.now();

    await ctx.db.patch(args.flagId, {
      status: "rejected",
      reviewedBy: admin.userId,
      reviewedAt: now,
      reviewNote: args.reviewNote,
      updatedAt: now,
    });

    // Forfeit pending credits for this referral event
    const pendingCredit = await ctx.db
      .query("pendingCredits")
      .withIndex("by_referralEvent", (q) => q.eq("referralEventId", flag.referralEventId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .first();

    if (pendingCredit) {
      await ctx.db.patch(pendingCredit._id, {
        status: "forfeited",
        forfeitedAt: now,
        forfeitReason: `admin_rejected: ${args.reviewNote ?? "no note"}`,
        updatedAt: now,
      });
    }

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.flag_rejected",
      flagId: args.flagId,
      adminId: admin.userId,
    }));

    return { success: true };
  },
});

/**
 * Admin: referral programme health dashboard stats.
 */
export const getReferralProgrammeHealth = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const allEvents = await ctx.db
      .query("referralEvents")
      .filter((q) => q.gt(q.field("createdAt"), thirtyDaysAgo))
      .collect();

    const total = allEvents.length;
    const passed = allEvents.filter((e) => e.status === "passed").length;
    const flagged = allEvents.filter((e) => e.status === "flagged").length;
    const rejected = allEvents.filter((e) => e.status === "rejected").length;

    const pendingFlags = await ctx.db
      .query("referralFlags")
      .withIndex("by_status_createdAt", (q) => q.eq("status", "pending_review"))
      .collect();

    const releasedCredits = await ctx.db
      .query("pendingCredits")
      .withIndex("by_status_createdAt", (q) => q.eq("status", "released"))
      .collect();

    const pendingCreditRecords = await ctx.db
      .query("pendingCredits")
      .withIndex("by_status_createdAt", (q) => q.eq("status", "pending"))
      .collect();

    const totalCreditsIssued = releasedCredits.reduce(
      (sum, c) => sum + c.referrerCredits + c.referredCredits,
      0
    );
    const totalCreditsPending = pendingCreditRecords.reduce(
      (sum, c) => sum + c.referrerCredits + c.referredCredits,
      0
    );

    return {
      period: "last_30_days",
      totalAttempts: total,
      passed,
      flagged,
      rejected,
      approvalRate: total > 0 ? Math.round((passed / total) * 100) : 0,
      flagRate: total > 0 ? Math.round((flagged / total) * 100) : 0,
      pendingReviewCount: pendingFlags.length,
      creditsIssued: totalCreditsIssued,
      creditsPending: totalCreditsPending,
    };
  },
});
