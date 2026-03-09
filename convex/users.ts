import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

const ADMIN_DOMAINS = ["mccaigs.com", "mccaigs.ai", "studentlyai.com"];
const BOOTSTRAP_SUPERADMIN_EMAIL = "mccaigsgroup@gmail.com";
const DEFAULT_WRITING_MODE = "assist" as const;

type WritingMode = "assist" | "write_for_me_when_asked";

function isAdminDomain(email: string): boolean {
  const domain = email.toLowerCase().split("@")[1];
  return domain ? ADMIN_DOMAINS.includes(domain) : false;
}

function resolveWritingMode(onboardingData: unknown): WritingMode {
  if (!onboardingData || typeof onboardingData !== "object") {
    return DEFAULT_WRITING_MODE;
  }

  const data = onboardingData as {
    aiPreferences?: { writingMode?: string };
  };

  if (data.aiPreferences?.writingMode === "write_for_me_when_asked") {
    return "write_for_me_when_asked";
  }

  return DEFAULT_WRITING_MODE;
}

/**
 * Get the current authenticated user's profile.
 * Returns null if not authenticated.
 */
export const getMe = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    const subject = identity.subject;

    // Try to find by subject first
    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", subject))
      .first();

    // Fallback to email lookup for backwards compatibility
    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      // Return minimal info if user record doesn't exist yet
      return {
        _id: null,
        subject,
        email: identity.email || null,
        name: identity.name || null,
        role: null,
        plan: null,
        writingMode: DEFAULT_WRITING_MODE as WritingMode,
      };
    }

    return {
      _id: user._id,
      subject: user.subject,
      email: user.email,
      name: user.name,
      imageUrl: user.imageUrl,
      role: user.role,
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      appKey: user.appKey,
      onboardingCompleted: user.onboardingCompleted ?? false,
      onboardingStep: user.onboardingStep ?? 1,
      onboardingData: user.onboardingData ?? {},
      writingMode: resolveWritingMode(user.onboardingData),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  },
});

/**
 * Legacy alias for getMe - kept for backwards compatibility
 */
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    const subject = identity.subject;

    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", subject))
      .first();

    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      return { email: identity.email, role: null };
    }

    return {
      email: user.email,
      role: user.role as "USER" | "ADMIN" | "SUPERADMIN",
    };
  },
});

/**
 * Upsert user from auth - called on sign-in or first load to ensure user record exists.
 * This is the canonical way to create/update user profiles from auth data.
 */
export const upsertUserFromAuth = mutation({
  args: {
    subject: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    appKey: v.optional(v.string()),
    referralCode: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated to upsert user");
    }

    // Verify the subject matches the authenticated user
    if (identity.subject !== args.subject) {
      throw new Error("Unauthorized: Subject mismatch");
    }

    const now = Date.now();

    // Phase 8.5: Normalise email casing to prevent duplicate-by-case issues
    const normalisedEmail = args.email?.toLowerCase();

    // Phase 9: Collect ALL matching users by subject AND email to detect/merge duplicates
    const bySubject = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", args.subject))
      .collect();

    const byEmail = normalisedEmail
      ? await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", normalisedEmail))
          .collect()
      : [];

    // Deduplicate: merge all matching records into a single set by _id
    const seenIds = new Set<string>();
    const allMatches = [];
    for (const u of [...bySubject, ...byEmail]) {
      if (!seenIds.has(u._id.toString())) {
        seenIds.add(u._id.toString());
        allMatches.push(u);
      }
    }

    if (allMatches.length > 0) {
      // Pick the canonical record: prefer SUPERADMIN > ADMIN > USER, then oldest createdAt
      const rolePriority: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, USER: 1 };
      allMatches.sort((a, b) => {
        const rDiff = (rolePriority[b.role] ?? 0) - (rolePriority[a.role] ?? 0);
        if (rDiff !== 0) return rDiff;
        return a.createdAt - b.createdAt; // oldest first
      });

      const canonical = allMatches[0];
      const duplicates = allMatches.slice(1);

      // Bootstrap: if this is the designated SUPERADMIN email, the existing
      // record is not yet SUPERADMIN, and no SUPERADMIN exists, promote now.
      let patchRole: "USER" | "ADMIN" | "SUPERADMIN" | undefined;
      if (
        normalisedEmail === BOOTSTRAP_SUPERADMIN_EMAIL &&
        canonical.role !== "SUPERADMIN"
      ) {
        const existingSuperAdmin = await ctx.db
          .query("users")
          .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
          .first();
        if (!existingSuperAdmin) {
          patchRole = "SUPERADMIN";
        }
      }

      // Update canonical record — link PENDING_INVITE users on first login
      await ctx.db.patch(canonical._id, {
        subject: args.subject,
        email: normalisedEmail ?? canonical.email,
        name: args.name ?? canonical.name,
        imageUrl: args.imageUrl ?? canonical.imageUrl,
        appKey: args.appKey ?? canonical.appKey,
        status: "ACTIVE",
        updatedAt: now,
        ...(patchRole ? { role: patchRole } : {}),
      });

      // Delete duplicates inline (auto-merge on upsert)
      for (const dup of duplicates) {
        await ctx.db.delete(dup._id);
      }

      // Non-blocking: run referral anti-cheat checks after upsert
      await ctx.scheduler.runAfter(0, internal.referral.checks.runSignupChecks, {
        userId: canonical._id,
        referralCode: args.referralCode,
        ipAddress: args.ipAddress,
      });

      return canonical._id;
    }

    // No existing user found — create new user
    // Bootstrap: if this is the designated SUPERADMIN email and no SUPERADMIN
    // exists yet, auto-promote. This breaks the chicken-and-egg deadlock where
    // the migration that promotes SUPERADMIN requires an existing SUPERADMIN.
    let role: "USER" | "ADMIN" | "SUPERADMIN" = "USER";
    if (normalisedEmail === BOOTSTRAP_SUPERADMIN_EMAIL) {
      const existingSuperAdmins = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
        .first();
      role = existingSuperAdmins ? "ADMIN" : "SUPERADMIN";
    } else if (normalisedEmail && isAdminDomain(normalisedEmail)) {
      role = "ADMIN";
    }

    const userId = await ctx.db.insert("users", {
      subject: args.subject,
      email: normalisedEmail,
      name: args.name,
      imageUrl: args.imageUrl,
      role,
      status: "ACTIVE",
      appKey: args.appKey ?? "studentlyai",
      createdAt: now,
      updatedAt: now,
    });

    // Non-blocking: run referral anti-cheat checks after new user creation
    await ctx.scheduler.runAfter(0, internal.referral.checks.runSignupChecks, {
      userId,
      referralCode: args.referralCode,
      ipAddress: args.ipAddress,
    });

    return userId;
  },
});

/**
 * Internal version of upsertUserFromAuth — bypasses ctx.auth checks.
 * Called from the trusted server-side /api/user/bootstrap route which
 * verifies Clerk authentication before invoking this mutation.
 * This solves the JWT-template mismatch where client-side ConvexProviderWithClerk
 * cannot establish auth but server-side Clerk verification works fine.
 */
export const upsertUserFromAuthInternal = internalMutation({
  args: {
    subject: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const normalisedEmail = args.email?.toLowerCase();

    const bySubject = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", args.subject))
      .collect();

    const byEmail = normalisedEmail
      ? await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", normalisedEmail))
          .collect()
      : [];

    const seenIds = new Set<string>();
    const allMatches = [];
    for (const u of [...bySubject, ...byEmail]) {
      if (!seenIds.has(u._id.toString())) {
        seenIds.add(u._id.toString());
        allMatches.push(u);
      }
    }

    if (allMatches.length > 0) {
      const rolePriority: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, USER: 1 };
      allMatches.sort((a, b) => {
        const rDiff = (rolePriority[b.role] ?? 0) - (rolePriority[a.role] ?? 0);
        if (rDiff !== 0) return rDiff;
        return a.createdAt - b.createdAt;
      });

      const canonical = allMatches[0];
      const duplicates = allMatches.slice(1);

      let patchRole: "USER" | "ADMIN" | "SUPERADMIN" | undefined;
      if (
        normalisedEmail === BOOTSTRAP_SUPERADMIN_EMAIL &&
        canonical.role !== "SUPERADMIN"
      ) {
        const existingSuperAdmin = await ctx.db
          .query("users")
          .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
          .first();
        if (!existingSuperAdmin) {
          patchRole = "SUPERADMIN";
        }
      }

      await ctx.db.patch(canonical._id, {
        subject: args.subject,
        email: normalisedEmail ?? canonical.email,
        name: args.name ?? canonical.name,
        imageUrl: args.imageUrl ?? canonical.imageUrl,
        appKey: args.appKey ?? canonical.appKey,
        status: "ACTIVE",
        updatedAt: now,
        ...(patchRole ? { role: patchRole } : {}),
      });

      for (const dup of duplicates) {
        await ctx.db.delete(dup._id);
      }

      return canonical._id;
    }

    let role: "USER" | "ADMIN" | "SUPERADMIN" = "USER";
    if (normalisedEmail === BOOTSTRAP_SUPERADMIN_EMAIL) {
      const existingSuperAdmins = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
        .first();
      role = existingSuperAdmins ? "ADMIN" : "SUPERADMIN";
    } else if (normalisedEmail && isAdminDomain(normalisedEmail)) {
      role = "ADMIN";
    }

    const userId = await ctx.db.insert("users", {
      subject: args.subject,
      email: normalisedEmail,
      name: args.name,
      imageUrl: args.imageUrl,
      role,
      status: "ACTIVE",
      appKey: args.appKey ?? "studentlyai",
      createdAt: now,
      updatedAt: now,
    });

    return userId;
  },
});

/**
 * Centralised requireCurrentUser — the ONE place all Convex files should use.
 *
 * Resolves the authenticated user via subject (primary) then email (fallback).
 * SUPERADMIN is never blocked even if auth state is partially misconfigured.
 *
 * Import in other files:
 *   import { requireCurrentUser } from "./users";
 */
export async function requireCurrentUser(
  ctx: { auth: { getUserIdentity: () => Promise<{ subject: string; email?: string } | null> }; db: any }
) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized");
  }

  let user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  // Fallback to email lookup for backwards compatibility
  if (!user && identity.email) {
    user = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", identity.email?.toLowerCase()))
      .first();
  }

  if (!user) {
    throw new Error("User not found");
  }

  return user;
}

/**
 * Check if a user has the SUPERADMIN role.
 */
export function isSuperAdmin(user: { role: string }): boolean {
  return user.role === "SUPERADMIN";
}

/**
 * Get the current user's writing assistance mode preference.
 * Stored server-side in users.onboardingData.aiPreferences.
 */
export const getWritingModePreference = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { writingMode: DEFAULT_WRITING_MODE as WritingMode };
    }

    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      return { writingMode: DEFAULT_WRITING_MODE as WritingMode };
    }

    return {
      writingMode: resolveWritingMode(user.onboardingData),
    };
  },
});

/**
 * Set the current user's writing assistance mode preference.
 */
export const setWritingModePreference = mutation({
  args: {
    writingMode: v.union(
      v.literal("assist"),
      v.literal("write_for_me_when_asked")
    ),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
    }

    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      throw new Error("User not found");
    }

    const existingData =
      (user.onboardingData as Record<string, unknown> | undefined) ?? {};
    const existingPrefs =
      (existingData.aiPreferences as Record<string, unknown> | undefined) ?? {};

    await ctx.db.patch(user._id, {
      onboardingData: {
        ...existingData,
        aiPreferences: {
          ...existingPrefs,
          writingMode: args.writingMode,
        },
      },
      updatedAt: Date.now(),
    });

    return { writingMode: args.writingMode };
  },
});
