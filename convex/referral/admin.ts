// convex/referral/admin.ts
// Admin mutations: ban/unban from referral programme, IP whitelist, disposable email blocklist.

import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

// ---------------------------------------------------------------------------
// Referral programme ban / unban
// ---------------------------------------------------------------------------

/**
 * Ban a user from the referral programme without banning their account.
 */
export const banUserFromReferrals = mutation({
  args: {
    targetUserId: v.id("users"),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const user = await ctx.db.get(args.targetUserId);
    if (!user) {
      throw new Error(`User not found: ${args.targetUserId}`);
    }

    await ctx.db.patch(args.targetUserId, {
      referralBanned: true,
      updatedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.ban_user",
      targetType: "User",
      targetId: args.targetUserId,
      summary: `Banned ${user.email ?? args.targetUserId} from referral programme. Reason: ${args.reason ?? "none"}`,
      metadata: { targetEmail: user.email, reason: args.reason },
      success: true,
    });

    return { success: true };
  },
});

/**
 * Unban a user from the referral programme.
 */
export const unbanUserFromReferrals = mutation({
  args: {
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const user = await ctx.db.get(args.targetUserId);
    if (!user) {
      throw new Error(`User not found: ${args.targetUserId}`);
    }

    await ctx.db.patch(args.targetUserId, {
      referralBanned: false,
      referralPaused: false,
      updatedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.unban_user",
      targetType: "User",
      targetId: args.targetUserId,
      summary: `Unbanned ${user.email ?? args.targetUserId} from referral programme`,
      metadata: { targetEmail: user.email },
      success: true,
    });

    return { success: true };
  },
});

/**
 * Unpause a user's referral earnings (clears auto-pause from velocity check).
 */
export const unpauseUserReferrals = mutation({
  args: {
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const user = await ctx.db.get(args.targetUserId);
    if (!user) {
      throw new Error(`User not found: ${args.targetUserId}`);
    }

    await ctx.db.patch(args.targetUserId, {
      referralPaused: false,
      updatedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.unpause_user",
      targetType: "User",
      targetId: args.targetUserId,
      summary: `Unpaused referral earnings for ${user.email ?? args.targetUserId}`,
      metadata: { targetEmail: user.email },
      success: true,
    });

    return { success: true };
  },
});

/**
 * List users who are banned or paused from the referral programme.
 */
export const listReferralRestrictedUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const allUsers = await ctx.db.query("users").collect();

    return allUsers
      .filter((u) => u.referralBanned || u.referralPaused)
      .map((u) => ({
        _id: u._id,
        email: u.email,
        name: u.name,
        referralBanned: u.referralBanned ?? false,
        referralPaused: u.referralPaused ?? false,
        createdAt: u.createdAt,
      }));
  },
});

// ---------------------------------------------------------------------------
// IP whitelist management
// ---------------------------------------------------------------------------

/**
 * Whitelist an IP address (e.g. university, library).
 * All existing and future signups from this IP will be marked whitelisted.
 */
export const whitelistIp = mutation({
  args: {
    ipAddress: v.string(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const existing = await ctx.db
      .query("ipSignups")
      .withIndex("by_ip", (q) => q.eq("ipAddress", args.ipAddress))
      .collect();

    for (const record of existing) {
      await ctx.db.patch(record._id, {
        whitelisted: true,
        whitelistedReason: args.reason,
      });
    }

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.whitelist_ip",
      targetType: "IpAddress",
      targetId: args.ipAddress,
      summary: `Whitelisted IP ${args.ipAddress}. Reason: ${args.reason}. Updated ${existing.length} existing records.`,
      metadata: { ipAddress: args.ipAddress, reason: args.reason, updatedRecords: existing.length },
      success: true,
    });

    return { success: true, updatedRecords: existing.length };
  },
});

/**
 * Remove whitelist status from an IP address.
 */
export const removeIpWhitelist = mutation({
  args: {
    ipAddress: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const existing = await ctx.db
      .query("ipSignups")
      .withIndex("by_ip", (q) => q.eq("ipAddress", args.ipAddress))
      .collect();

    for (const record of existing) {
      await ctx.db.patch(record._id, {
        whitelisted: false,
        whitelistedReason: undefined,
      });
    }

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.remove_ip_whitelist",
      targetType: "IpAddress",
      targetId: args.ipAddress,
      summary: `Removed whitelist from IP ${args.ipAddress}. Updated ${existing.length} records.`,
      metadata: { ipAddress: args.ipAddress, updatedRecords: existing.length },
      success: true,
    });

    return { success: true, updatedRecords: existing.length };
  },
});

/**
 * List all whitelisted IPs.
 */
export const listWhitelistedIps = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const all = await ctx.db
      .query("ipSignups")
      .filter((q) => q.eq(q.field("whitelisted"), true))
      .collect();

    // Deduplicate by IP
    const seen = new Set<string>();
    const result: Array<{ ipAddress: string; reason: string | undefined; firstSeen: number }> = [];
    for (const r of all) {
      if (!seen.has(r.ipAddress)) {
        seen.add(r.ipAddress);
        result.push({
          ipAddress: r.ipAddress,
          reason: r.whitelistedReason,
          firstSeen: r.createdAt,
        });
      }
    }

    return result;
  },
});

// ---------------------------------------------------------------------------
// Disposable email domain blocklist management
// ---------------------------------------------------------------------------

/**
 * Add a domain to the disposable email blocklist.
 */
export const addDisposableEmailDomain = mutation({
  args: {
    domain: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const normalised = args.domain.toLowerCase().trim().replace(/^@/, "");
    if (!normalised || !normalised.includes(".")) {
      throw new Error("Invalid domain format");
    }

    const existing = await ctx.db
      .query("disposableEmailDomains")
      .withIndex("by_domain", (q) => q.eq("domain", normalised))
      .first();

    if (existing) {
      return { success: true, created: false, message: "Domain already in blocklist" };
    }

    await ctx.db.insert("disposableEmailDomains", {
      domain: normalised,
      addedBy: admin.email,
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.add_disposable_domain",
      targetType: "DisposableEmailDomain",
      targetId: normalised,
      summary: `Added ${normalised} to disposable email blocklist`,
      metadata: { domain: normalised },
      success: true,
    });

    return { success: true, created: true };
  },
});

/**
 * Remove a domain from the disposable email blocklist.
 */
export const removeDisposableEmailDomain = mutation({
  args: {
    domain: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const normalised = args.domain.toLowerCase().trim().replace(/^@/, "");

    const existing = await ctx.db
      .query("disposableEmailDomains")
      .withIndex("by_domain", (q) => q.eq("domain", normalised))
      .first();

    if (!existing) {
      return { success: false, message: "Domain not found in blocklist" };
    }

    await ctx.db.delete(existing._id);

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "referral.remove_disposable_domain",
      targetType: "DisposableEmailDomain",
      targetId: normalised,
      summary: `Removed ${normalised} from disposable email blocklist`,
      metadata: { domain: normalised },
      success: true,
    });

    return { success: true };
  },
});

/**
 * List all disposable email domains in the blocklist.
 */
export const listDisposableEmailDomains = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdminRole(ctx, ["ADMIN", "SUPERADMIN"]);

    const limit = Math.min(args.limit ?? 200, 500);

    return await ctx.db
      .query("disposableEmailDomains")
      .order("desc")
      .take(limit);
  },
});

/**
 * Seed the disposable email blocklist with a curated set of known providers.
 * Safe to run multiple times — skips existing entries.
 */
export const seedDisposableEmailDomains = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdminRole(ctx, ["SUPERADMIN"]);

    const KNOWN_DISPOSABLE_DOMAINS = [
      "mailinator.com",
      "guerrillamail.com",
      "guerrillamail.net",
      "guerrillamail.org",
      "guerrillamail.biz",
      "guerrillamail.de",
      "guerrillamail.info",
      "temp-mail.org",
      "tempmail.com",
      "throwam.com",
      "throwaway.email",
      "yopmail.com",
      "yopmail.fr",
      "cool.fr.nf",
      "jetable.fr.nf",
      "nospam.ze.tc",
      "nomail.xl.cx",
      "mega.zik.dj",
      "speed.1s.fr",
      "courriel.fr.nf",
      "moncourrier.fr.nf",
      "monemail.fr.nf",
      "monmail.fr.nf",
      "trashmail.at",
      "trashmail.com",
      "trashmail.io",
      "trashmail.me",
      "trashmail.net",
      "trashmail.org",
      "dispostable.com",
      "mailnull.com",
      "spamgourmet.com",
      "spamgourmet.net",
      "spamgourmet.org",
      "spamex.com",
      "spamfree24.org",
      "spamfree24.de",
      "spamfree24.eu",
      "spamfree24.info",
      "spamfree24.net",
      "spamfree.eu",
      "spam4.me",
      "sharklasers.com",
      "guerrillamailblock.com",
      "grr.la",
      "spam.la",
      "maildrop.cc",
      "mailnesia.com",
      "mailnull.com",
      "discard.email",
      "spamgrap.com",
      "fakeinbox.com",
      "tempinbox.com",
      "10minutemail.com",
      "10minutemail.net",
      "20minutemail.com",
      "tempr.email",
      "discard.email",
      "filzmail.com",
      "throwam.com",
      "spamherelots.com",
      "spamhereplease.com",
      "mailscrap.com",
      "spamspot.com",
      "spamthisplease.com",
      "fakedemail.com",
      "mailnew.com",
      "spamgrap.com",
    ];

    const now = Date.now();
    let added = 0;
    let skipped = 0;

    for (const domain of KNOWN_DISPOSABLE_DOMAINS) {
      const existing = await ctx.db
        .query("disposableEmailDomains")
        .withIndex("by_domain", (q) => q.eq("domain", domain))
        .first();

      if (existing) {
        skipped++;
        continue;
      }

      await ctx.db.insert("disposableEmailDomains", {
        domain,
        addedBy: "seed",
        createdAt: now,
      });
      added++;
    }

    return { success: true, added, skipped, total: KNOWN_DISPOSABLE_DOMAINS.length };
  },
});
