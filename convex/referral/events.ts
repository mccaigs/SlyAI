// convex/referral/events.ts
// Immutable referral event log — records every referral attempt with all signals.

import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";

/**
 * Log a referral event. Immutable — never updated after creation.
 * Returns the new event ID.
 */
export const logReferralEvent = internalMutation({
  args: {
    referralCode: v.optional(v.string()),
    referrerId: v.optional(v.id("users")),
    referredId: v.optional(v.id("users")),
    status: v.union(
      v.literal("signup_attempt"),
      v.literal("passed"),
      v.literal("flagged"),
      v.literal("rejected"),
    ),
    signals: v.object({
      ipAddress: v.optional(v.string()),
      deviceFingerprintHash: v.optional(v.string()),
      emailDomain: v.optional(v.string()),
      isDisposableEmail: v.optional(v.boolean()),
      ipSignupCount30d: v.optional(v.number()),
      referrerVelocity24h: v.optional(v.number()),
      accountAgeMs: v.optional(v.number()),
      hasAiInteraction: v.optional(v.boolean()),
      selfReferralSignals: v.optional(v.array(v.string())),
    }),
    flagReasons: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const eventId = await ctx.db.insert("referralEvents", {
      referralCode: args.referralCode,
      referrerId: args.referrerId,
      referredId: args.referredId,
      status: args.status,
      signals: args.signals,
      flagReasons: args.flagReasons,
      createdAt: now,
      updatedAt: now,
    });

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.event_logged",
      eventId,
      status: args.status,
      referrerId: args.referrerId,
      referredId: args.referredId,
      flagReasons: args.flagReasons,
    }));

    return eventId;
  },
});

/**
 * Update the status of an existing referral event.
 * Used when a signup_attempt is later resolved to passed/flagged/rejected.
 */
export const updateReferralEventStatus = internalMutation({
  args: {
    eventId: v.id("referralEvents"),
    status: v.union(
      v.literal("signup_attempt"),
      v.literal("passed"),
      v.literal("flagged"),
      v.literal("rejected"),
    ),
    flagReasons: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.eventId, {
      status: args.status,
      flagReasons: args.flagReasons,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Admin query: list referral events with optional filters.
 */
export const listReferralEvents = query({
  args: {
    status: v.optional(v.union(
      v.literal("signup_attempt"),
      v.literal("passed"),
      v.literal("flagged"),
      v.literal("rejected"),
    )),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const limit = Math.min(args.limit ?? 50, 200);

    let eventsQuery;
    if (args.status) {
      eventsQuery = ctx.db
        .query("referralEvents")
        .withIndex("by_status_createdAt", (q) => q.eq("status", args.status!))
        .order("desc");
    } else {
      eventsQuery = ctx.db
        .query("referralEvents")
        .order("desc");
    }

    return await eventsQuery.take(limit);
  },
});

/**
 * Internal query: get a referral event by ID.
 */
export const getReferralEvent = internalQuery({
  args: {
    eventId: v.id("referralEvents"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.eventId);
  },
});
