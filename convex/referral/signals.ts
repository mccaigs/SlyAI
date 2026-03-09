// convex/referral/signals.ts
// Mutations and queries for recording and checking anti-cheat signals.

import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "../_generated/server";

/**
 * Record a browser fingerprint for a user.
 * Called client-side after signup via the /api/referral/record-fingerprint route.
 * Idempotent — if the same hash already exists for this user, no-op.
 */
export const recordDeviceFingerprint = internalMutation({
  args: {
    userId: v.id("users"),
    fingerprintHash: v.string(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("deviceFingerprints")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (existing && existing.fingerprintHash === args.fingerprintHash) {
      return { recorded: false, reason: "already_exists" };
    }

    await ctx.db.insert("deviceFingerprints", {
      userId: args.userId,
      fingerprintHash: args.fingerprintHash,
      userAgent: args.userAgent,
      createdAt: Date.now(),
    });

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.fingerprint_recorded",
      userId: args.userId,
      fingerprintHash: args.fingerprintHash.substring(0, 8) + "...",
    }));

    return { recorded: true };
  },
});

/**
 * Public mutation — called from the client via /api/referral/record-fingerprint.
 * Requires auth; resolves userId from session.
 */
export const recordMyDeviceFingerprint = mutation({
  args: {
    fingerprintHash: v.string(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { recorded: false, reason: "unauthenticated" };
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      return { recorded: false, reason: "user_not_found" };
    }

    const existing = await ctx.db
      .query("deviceFingerprints")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing && existing.fingerprintHash === args.fingerprintHash) {
      return { recorded: false, reason: "already_exists" };
    }

    await ctx.db.insert("deviceFingerprints", {
      userId: user._id,
      fingerprintHash: args.fingerprintHash,
      userAgent: args.userAgent,
      createdAt: Date.now(),
    });

    return { recorded: true };
  },
});

/**
 * Record an IP signup event for a user.
 * Called internally from runSignupChecks.
 */
export const recordIpSignup = internalMutation({
  args: {
    userId: v.id("users"),
    ipAddress: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.ipAddress || args.ipAddress === "unknown") {
      return { recorded: false };
    }

    await ctx.db.insert("ipSignups", {
      userId: args.userId,
      ipAddress: args.ipAddress,
      createdAt: Date.now(),
    });

    return { recorded: true };
  },
});

/**
 * Count how many signups have occurred from a given IP in the last 30 days.
 * Returns the count and whether the IP is whitelisted.
 */
export const getIpSignupInfo = internalQuery({
  args: {
    ipAddress: v.string(),
  },
  handler: async (ctx, args) => {
    if (!args.ipAddress || args.ipAddress === "unknown") {
      return { count: 0, whitelisted: false };
    }

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const allSignups = await ctx.db
      .query("ipSignups")
      .withIndex("by_ip_createdAt", (q) =>
        q.eq("ipAddress", args.ipAddress).gt("createdAt", thirtyDaysAgo)
      )
      .collect();

    const whitelisted = allSignups.some((s) => s.whitelisted === true);

    return { count: allSignups.length, whitelisted };
  },
});

/**
 * Check whether an email domain is on the disposable email blocklist.
 */
export const checkDisposableEmail = internalQuery({
  args: {
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const domain = args.email.toLowerCase().split("@")[1];
    if (!domain) {
      return { isDisposable: false, domain: "" };
    }

    const entry = await ctx.db
      .query("disposableEmailDomains")
      .withIndex("by_domain", (q) => q.eq("domain", domain))
      .first();

    return { isDisposable: !!entry, domain };
  },
});

/**
 * Get all device fingerprints for a user.
 */
export const getFingerprintsForUser = internalQuery({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("deviceFingerprints")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

/**
 * Find users who share a device fingerprint hash.
 * Returns user IDs that have the same fingerprint (excluding the given userId).
 */
export const findUsersWithFingerprint = internalQuery({
  args: {
    fingerprintHash: v.string(),
    excludeUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const matches = await ctx.db
      .query("deviceFingerprints")
      .withIndex("by_hash", (q) => q.eq("fingerprintHash", args.fingerprintHash))
      .collect();

    return matches
      .filter((m) => m.userId !== args.excludeUserId)
      .map((m) => m.userId);
  },
});

/**
 * Count how many referrals a referrer has generated in the last 24 hours.
 */
export const getReferrerVelocity24h = internalQuery({
  args: {
    referrerId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

    const events = await ctx.db
      .query("referralEvents")
      .withIndex("by_referrer", (q) => q.eq("referrerId", args.referrerId))
      .collect();

    return events.filter((e) => e.createdAt > oneDayAgo).length;
  },
});

/**
 * Count how many referrals a new user has generated in the last 1 hour.
 * Used to detect new accounts that immediately start referring.
 */
export const getNewUserReferralVelocity1h = internalQuery({
  args: {
    referrerId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;

    const events = await ctx.db
      .query("referralEvents")
      .withIndex("by_referrer", (q) => q.eq("referrerId", args.referrerId))
      .collect();

    return events.filter((e) => e.createdAt > oneHourAgo).length;
  },
});
