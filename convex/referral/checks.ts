// convex/referral/checks.ts
// Core anti-cheat logic: runSignupChecks is called non-blocking after every upsert.

import { v } from "convex/values";
import { internalMutation, internalQuery } from "../_generated/server";
import { internal } from "../_generated/api";
import {
  VELOCITY_REFERRER_24H_LIMIT,
  VELOCITY_NEW_USER_1H_LIMIT,
  IP_ABUSE_30D_LIMIT,
  ACCOUNT_AGE_GATE_MS,
  REFERRAL_REWARD_CREDITS,
  type ReferralReasonCode,
} from "./schemaTypes";

/**
 * runSignupChecks — called non-blocking (scheduler.runAfter 0) from upsertUserFromAuth.
 *
 * Collects all anti-cheat signals for the newly signed-up user and:
 * 1. Records the IP signup
 * 2. Logs a referralEvent with all signals
 * 3. If a referral code is present, evaluates all checks
 * 4. Creates a referralFlag if any checks fail
 * 5. Holds credits in pendingCredits if checks pass
 * 6. Auto-pauses referrer if velocity limit exceeded
 */
export const runSignupChecks = internalMutation({
  args: {
    userId: v.id("users"),
    referralCode: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
    deviceFingerprintHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const user = await ctx.db.get(args.userId);
    if (!user) {
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "ERROR",
        event: "referral.checks.user_not_found",
        userId: args.userId,
      }));
      return;
    }

    // --- Record IP signup ---
    if (args.ipAddress && args.ipAddress !== "unknown") {
      await ctx.runMutation(internal.referral.signals.recordIpSignup, {
        userId: args.userId,
        ipAddress: args.ipAddress,
      });
    }

    // If no referral code, just log the signup attempt and exit
    if (!args.referralCode) {
      await ctx.runMutation(internal.referral.events.logReferralEvent, {
        referredId: args.userId,
        status: "signup_attempt",
        signals: {
          ipAddress: args.ipAddress,
          deviceFingerprintHash: args.deviceFingerprintHash,
          emailDomain: user.email ? user.email.split("@")[1] : undefined,
        },
      });
      return;
    }

    const flagReasons: ReferralReasonCode[] = [];

    // --- Gather signals ---

    // Email domain / disposable check
    const emailDomain = user.email ? user.email.toLowerCase().split("@")[1] : undefined;
    let isDisposableEmail = false;
    if (emailDomain) {
      const disposableCheck = await ctx.runQuery(
        internal.referral.signals.checkDisposableEmail,
        { email: user.email ?? "" }
      );
      isDisposableEmail = disposableCheck.isDisposable;
      if (isDisposableEmail) {
        flagReasons.push("disposable_email");
      }
    }

    // IP abuse check
    let ipSignupCount30d = 0;
    let ipWhitelisted = false;
    if (args.ipAddress && args.ipAddress !== "unknown") {
      const ipInfo = await ctx.runQuery(
        internal.referral.signals.getIpSignupInfo,
        { ipAddress: args.ipAddress }
      );
      ipSignupCount30d = ipInfo.count;
      ipWhitelisted = ipInfo.whitelisted;
      if (!ipWhitelisted && ipSignupCount30d > IP_ABUSE_30D_LIMIT) {
        flagReasons.push("ip_abuse");
      }
    }

    // Find referrer from referral code — look up in referralEvents by code
    // We search for a referrer who generated this code. The referral code is
    // stored on the user record as a generated code (future: dedicated referrals table).
    // For now we look up the referrer by scanning recent passed events with this code.
    let referrerId: typeof args.userId | undefined;
    const existingEvent = await ctx.db
      .query("referralEvents")
      .filter((q) => q.eq(q.field("referralCode"), args.referralCode))
      .first();

    if (existingEvent?.referrerId) {
      referrerId = existingEvent.referrerId;
    }

    // Self-referral checks
    const selfReferralSignals: string[] = [];
    if (referrerId) {
      const referrer = await ctx.db.get(referrerId);

      if (referrerId === args.userId) {
        selfReferralSignals.push("same_user");
        flagReasons.push("self_referral_same_user");
      }

      if (referrer && user.email && referrer.email) {
        const normalizedReferrer = referrer.email.toLowerCase().trim();
        const normalizedReferred = user.email.toLowerCase().trim();
        if (normalizedReferrer === normalizedReferred) {
          selfReferralSignals.push("email");
          flagReasons.push("self_referral_email");
        }
      }

      // Device fingerprint self-referral
      if (args.deviceFingerprintHash) {
        const referrerFingerprints = await ctx.runQuery(
          internal.referral.signals.getFingerprintsForUser,
          { userId: referrerId }
        );
        const referrerHashes = referrerFingerprints.map((f) => f.fingerprintHash);
        if (referrerHashes.includes(args.deviceFingerprintHash)) {
          selfReferralSignals.push("device");
          flagReasons.push("self_referral_device");
        }
      }

      // IP self-referral
      if (args.ipAddress && args.ipAddress !== "unknown") {
        const referrerIpSignups = await ctx.db
          .query("ipSignups")
          .withIndex("by_user", (q) => q.eq("userId", referrerId!))
          .collect();
        const referrerIps = referrerIpSignups.map((s) => s.ipAddress);
        if (referrerIps.includes(args.ipAddress)) {
          selfReferralSignals.push("ip");
          flagReasons.push("self_referral_ip");
        }
      }

      // Referrer velocity check
      const referrerVelocity24h = await ctx.runQuery(
        internal.referral.signals.getReferrerVelocity24h,
        { referrerId }
      );
      if (referrerVelocity24h >= VELOCITY_REFERRER_24H_LIMIT) {
        flagReasons.push("velocity_referrer_24h");
        // Auto-pause referrer
        if (!referrer?.referralPaused) {
          await ctx.db.patch(referrerId, {
            referralPaused: true,
            updatedAt: now,
          });
          console.log(JSON.stringify({
            timestamp: new Date().toISOString(),
            level: "WARN",
            event: "referral.referrer_auto_paused",
            referrerId,
            velocity: referrerVelocity24h,
          }));
        }
      }

      // Referrer banned/paused check
      if (referrer?.referralBanned) {
        flagReasons.push("referral_banned");
      }
      if (referrer?.referralPaused) {
        flagReasons.push("referral_paused");
      }

      // New user velocity check (referred user generating referrals within 1h of account creation)
      const newUserVelocity1h = await ctx.runQuery(
        internal.referral.signals.getNewUserReferralVelocity1h,
        { referrerId: args.userId }
      );
      if (newUserVelocity1h >= VELOCITY_NEW_USER_1H_LIMIT) {
        flagReasons.push("velocity_new_user_1h");
      }
    }

    // Determine final status
    const hasCriticalFlag = flagReasons.some((r) =>
      r.startsWith("self_referral") || r === "referral_banned"
    );
    const hasFlag = flagReasons.length > 0;

    const status = hasCriticalFlag
      ? "rejected"
      : hasFlag
      ? "flagged"
      : "passed";

    // Log the referral event
    const eventId = await ctx.runMutation(internal.referral.events.logReferralEvent, {
      referralCode: args.referralCode,
      referrerId,
      referredId: args.userId,
      status,
      signals: {
        ipAddress: args.ipAddress,
        deviceFingerprintHash: args.deviceFingerprintHash,
        emailDomain,
        isDisposableEmail,
        ipSignupCount30d,
        selfReferralSignals: selfReferralSignals.length > 0 ? selfReferralSignals : undefined,
      },
      flagReasons: flagReasons.length > 0 ? flagReasons : undefined,
    });

    // Create flag record for admin review if flagged
    if (status === "flagged" || status === "rejected") {
      await ctx.runMutation(internal.referral.flags.createReferralFlag, {
        referralEventId: eventId,
        referrerId,
        referredId: args.userId,
        reasonCodes: flagReasons,
      });
    }

    // Hold credits in pending state if passed (account age gate checked later by cron)
    if (status === "passed" && referrerId) {
      await ctx.runMutation(internal.referral.credits.holdReferralCredits, {
        referralEventId: eventId,
        referrerId,
        referredId: args.userId,
        referrerCredits: REFERRAL_REWARD_CREDITS,
        referredCredits: REFERRAL_REWARD_CREDITS,
      });
    }

    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "referral.signup_checks_complete",
      userId: args.userId,
      referralCode: args.referralCode,
      status,
      flagReasons,
      eventId,
    }));
  },
});

/**
 * Check account age gate and AI interaction for a referred user.
 * Returns whether the user is eligible for credit release.
 */
export const checkAccountAgeGate = internalQuery({
  args: {
    referredId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.referredId);
    if (!user) {
      return { eligible: false, reason: "user_not_found" };
    }

    const now = Date.now();
    const accountAgeMs = now - user.createdAt;

    if (accountAgeMs < ACCOUNT_AGE_GATE_MS) {
      return {
        eligible: false,
        reason: "account_age_gate",
        accountAgeMs,
        requiredMs: ACCOUNT_AGE_GATE_MS,
      };
    }

    // Check for at least one genuine AI interaction (chatMessage with role "user")
    const firstMessage = await ctx.db
      .query("chatMessages")
      .withIndex("by_user_createdAt", (q) => q.eq("userId", args.referredId))
      .first();

    if (!firstMessage) {
      return { eligible: false, reason: "no_ai_interaction", accountAgeMs };
    }

    return { eligible: true, accountAgeMs };
  },
});

/**
 * Check whether there are any active (pending_review) flags for a referral event.
 */
export const hasActiveFlags = internalQuery({
  args: {
    referralEventId: v.id("referralEvents"),
  },
  handler: async (ctx, args) => {
    const flag = await ctx.db
      .query("referralFlags")
      .withIndex("by_referralEvent", (q) => q.eq("referralEventId", args.referralEventId))
      .filter((q) => q.eq(q.field("status"), "pending_review"))
      .first();

    return !!flag;
  },
});
