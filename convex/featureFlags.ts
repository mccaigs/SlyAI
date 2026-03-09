// convex/featureFlags.ts
// DB-backed feature flags for kill switches
// Admin-controlled, checked before ALL AI calls
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Well-known feature flag keys
 * These are the ONLY flags that matter for Phase 1
 */
export const FEATURE_FLAGS = {
    CHAT_ENABLED: "chat_enabled",
    AGENTS_ENABLED: "agents_enabled",
    AI_GLOBAL_ENABLED: "ai_global_enabled", // Master kill switch
} as const;

/**
 * Get a single feature flag value
 * Returns false if flag doesn't exist (fail-safe)
 */
export const getFeatureFlag = query({
    args: {
        key: v.string(),
    },
    handler: async (ctx, args) => {
        const flag = await ctx.db
            .query("featureFlags")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        // Default to false if flag doesn't exist (fail-safe: disabled by default)
        return flag?.enabled ?? false;
    },
});

/**
 * Get all feature flags
 * For admin dashboard display
 */
export const getAllFeatureFlags = query({
    args: {},
    handler: async (ctx) => {
        const flags = await ctx.db.query("featureFlags").collect();

        // Build a map of key -> value
        const flagMap: Record<string, { enabled: boolean; updatedAt: number; updatedBy?: string }> = {};
        for (const flag of flags) {
            flagMap[flag.key] = {
                enabled: flag.enabled,
                updatedAt: flag.updatedAt,
                updatedBy: flag.updatedBy,
            };
        }

        // Ensure all known flags are present with defaults
        for (const key of Object.values(FEATURE_FLAGS)) {
            if (!flagMap[key]) {
                flagMap[key] = { enabled: false, updatedAt: 0, updatedBy: undefined };
            }
        }

        return flagMap;
    },
});

/**
 * Set a feature flag value
 * Admin-only operation
 */
export const setFeatureFlag = mutation({
    args: {
        key: v.string(),
        enabled: v.boolean(),
        adminEmail: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized: Must be authenticated");
        }

        // Verify caller is admin
        const user = await ctx.db
            .query("users")
            .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
            .first();

        if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
            throw new Error("Unauthorized: Admin access required");
        }

        const now = Date.now();

        // Check if flag exists
        const existingFlag = await ctx.db
            .query("featureFlags")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        if (existingFlag) {
            // Update existing flag
            await ctx.db.patch(existingFlag._id, {
                enabled: args.enabled,
                updatedAt: now,
                updatedBy: args.adminEmail ?? user.email ?? identity.subject,
            });
        } else {
            // Create new flag
            await ctx.db.insert("featureFlags", {
                key: args.key,
                enabled: args.enabled,
                createdAt: now,
                updatedAt: now,
                updatedBy: args.adminEmail ?? user.email ?? identity.subject,
            });
        }

        console.log(`[FeatureFlag] ${args.key} set to ${args.enabled} by ${user.email}`);

        return { success: true };
    },
});

/**
 * Initialize default feature flags
 * Called once during setup to ensure all flags exist
 */
export const initializeFeatureFlags = mutation({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized: Must be authenticated");
        }

        // Verify caller is admin
        const user = await ctx.db
            .query("users")
            .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
            .first();

        if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
            throw new Error("Unauthorized: Admin access required");
        }

        const now = Date.now();
        let created = 0;

        // Initialize all known flags with defaults
        const defaults: Record<string, boolean> = {
            [FEATURE_FLAGS.CHAT_ENABLED]: true, // Chat is ON by default
            [FEATURE_FLAGS.AGENTS_ENABLED]: true, // Agents are ON by default
            [FEATURE_FLAGS.AI_GLOBAL_ENABLED]: true, // AI is ON by default
        };

        for (const [key, defaultEnabled] of Object.entries(defaults)) {
            const existing = await ctx.db
                .query("featureFlags")
                .withIndex("by_key", (q) => q.eq("key", key))
                .first();

            if (!existing) {
                await ctx.db.insert("featureFlags", {
                    key,
                    enabled: defaultEnabled,
                    createdAt: now,
                    updatedAt: now,
                    updatedBy: user.email ?? identity.subject,
                });
                created++;
            }
        }

        console.log(`[FeatureFlags] Initialized ${created} new feature flags`);

        return { success: true, created };
    },
});

/**
 * Check if AI features are enabled (master + specific check)
 * Used before ALL AI calls
 */
export const checkAIAccess = query({
    args: {
        feature: v.union(v.literal("chat"), v.literal("agents")),
    },
    handler: async (ctx, args) => {
        // SUPERADMIN bypass - full access regardless of kill switches
        const identity = await ctx.auth.getUserIdentity();
        if (identity) {
            const user = await ctx.db
                .query("users")
                .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
                .first();
            
            if (user?.role === "SUPERADMIN") {
                return {
                    allowed: true,
                    reason: "superadmin_bypass",
                    isSuperAdmin: true,
                };
            }
        }

        // Check master kill switch first
        const globalFlag = await ctx.db
            .query("featureFlags")
            .withIndex("by_key", (q) => q.eq("key", FEATURE_FLAGS.AI_GLOBAL_ENABLED))
            .first();

        // If master switch is OFF, block everything
        if (globalFlag && !globalFlag.enabled) {
            return {
                allowed: false,
                reason: "ai_disabled_globally",
                message: "AI features are temporarily disabled. Please try again later.",
            };
        }

        // Check feature-specific flag
        const featureKey = args.feature === "chat"
            ? FEATURE_FLAGS.CHAT_ENABLED
            : FEATURE_FLAGS.AGENTS_ENABLED;

        const featureFlag = await ctx.db
            .query("featureFlags")
            .withIndex("by_key", (q) => q.eq("key", featureKey))
            .first();

        // If feature flag is OFF, block this feature
        if (featureFlag && !featureFlag.enabled) {
            return {
                allowed: false,
                reason: `${args.feature}_disabled`,
                message: `${args.feature === "chat" ? "Chat" : "Agent"} features are temporarily disabled. Please try again later.`,
            };
        }

        // Default to allowed if flags don't exist (bootstrap state)
        return { allowed: true };
    },
});
