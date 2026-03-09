// convex/subscriptions.ts
// Stripe subscription state management - server-side authoritative source
import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Subscription status enum - mirrors Stripe subscription statuses
 */
const SUBSCRIPTION_STATUSES = [
    "active",
    "trialing",
    "past_due",
    "canceled",
    "unpaid",
    "incomplete",
    "incomplete_expired",
    "paused",
] as const;

/**
 * Check if a subscription status allows AI access
 * ONLY "active" and "trialing" permit access
 */
export function isSubscriptionValid(status: string | null | undefined): boolean {
    return status === "active" || status === "trialing";
}

export function deriveSubscriptionUiValidity(
    status: string | null | undefined,
    planExpiresAt: number | null | undefined,
): boolean {
    if (!isSubscriptionValid(status)) {
        return false;
    }

    if (planExpiresAt && planExpiresAt < Date.now()) {
        return false;
    }

    return true;
}

/**
 * Get subscription state for the current user
 * Used by frontend to display subscription info
 */
export const getMySubscription = query({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            return null;
        }

        const user = await ctx.db
            .query("users")
            .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
            .first();

        if (!user) {
            return null;
        }

        return {
            plan: user.plan ?? null,
            planExpiresAt: user.planExpiresAt ?? null,
            subscriptionStatus: user.subscriptionStatus ?? null,
            stripeCustomerId: user.stripeCustomerId ?? null,
            stripeSubscriptionId: user.stripeSubscriptionId ?? null,
            isValid: deriveSubscriptionUiValidity(
                user.subscriptionStatus,
                user.planExpiresAt ?? null,
            ),
        };
    },
});

/**
 * Get user subscription by Stripe customer ID
 * Used internally by webhook handler
 */
export const getUserByStripeCustomerId = query({
    args: {
        stripeCustomerId: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await ctx.db
            .query("users")
            .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", args.stripeCustomerId))
            .first();

        return user;
    },
});

/**
 * Update subscription from Stripe webhook
 * Called by webhook handler after signature verification
 */
export const updateSubscriptionFromWebhook = mutation({
    args: {
        stripeCustomerId: v.string(),
        stripeSubscriptionId: v.string(),
        subscriptionStatus: v.string(),
        planSlug: v.optional(v.string()),
        periodEnd: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const now = Date.now();

        // Find user by Stripe customer ID
        const user = await ctx.db
            .query("users")
            .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", args.stripeCustomerId))
            .first();

        if (!user) {
            console.error(`[Webhook] User not found for stripeCustomerId: ${args.stripeCustomerId.substring(0, 8)}...`);
            throw new Error("User not found for Stripe customer ID");
        }

        // Update subscription state
        await ctx.db.patch(user._id, {
            stripeSubscriptionId: args.stripeSubscriptionId,
            subscriptionStatus: args.subscriptionStatus,
            plan: args.planSlug ?? user.plan,
            planExpiresAt: args.periodEnd,
            updatedAt: now,
        });

        console.log(`[Webhook] Updated subscription for user ${String(user._id).substring(0, 8)}...: status=${args.subscriptionStatus}, plan=${args.planSlug}`);

        return { success: true, userId: user._id };
    },
});

/**
 * Associate Stripe customer ID with user after checkout session completed
 * Called by webhook handler for checkout.session.completed
 */
export const associateStripeCustomer = mutation({
    args: {
        userId: v.string(), // Clerk subject from checkout metadata
        stripeCustomerId: v.string(),
        stripeSubscriptionId: v.optional(v.string()),
        subscriptionStatus: v.optional(v.string()),
        planSlug: v.optional(v.string()),
        periodEnd: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const now = Date.now();

        // Find user by subject (userId is Clerk subject)
        const user = await ctx.db
            .query("users")
            .withIndex("by_subject", (q) => q.eq("subject", args.userId))
            .first();

        if (!user) {
            console.error(`[Webhook] User not found for subject: ${args.userId.substring(0, 8)}...`);
            throw new Error("User not found for Clerk subject");
        }

        // Check if this Stripe customer is already associated with another user
        const existingCustomer = await ctx.db
            .query("users")
            .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", args.stripeCustomerId))
            .first();

        if (existingCustomer && existingCustomer._id !== user._id) {
            console.error(`[Webhook] Stripe customer ${args.stripeCustomerId.substring(0, 8)}... already associated with different user`);
            throw new Error("Stripe customer already associated with another user");
        }

        // Associate customer and update subscription state
        await ctx.db.patch(user._id, {
            stripeCustomerId: args.stripeCustomerId,
            stripeSubscriptionId: args.stripeSubscriptionId ?? user.stripeSubscriptionId,
            subscriptionStatus: args.subscriptionStatus ?? "active",
            plan: args.planSlug ?? user.plan,
            planExpiresAt: args.periodEnd,
            updatedAt: now,
        });

        console.log(`[Webhook] Associated Stripe customer ${args.stripeCustomerId.substring(0, 8)}... with user ${String(user._id).substring(0, 8)}...`);

        return { success: true, userId: user._id };
    },
});

/**
 * Handle payment failure - update status to unpaid
 */
export const handlePaymentFailed = mutation({
    args: {
        stripeCustomerId: v.string(),
        stripeSubscriptionId: v.string(),
    },
    handler: async (ctx, args) => {
        const now = Date.now();

        const user = await ctx.db
            .query("users")
            .withIndex("by_stripeCustomerId", (q) => q.eq("stripeCustomerId", args.stripeCustomerId))
            .first();

        if (!user) {
            console.error(`[Webhook] User not found for stripeCustomerId: ${args.stripeCustomerId.substring(0, 8)}...`);
            return { success: false, error: "User not found" };
        }

        // Update status to indicate payment issue
        await ctx.db.patch(user._id, {
            subscriptionStatus: "past_due",
            updatedAt: now,
        });

        console.log(`[Webhook] Payment failed for user ${String(user._id).substring(0, 8)}..., status set to past_due`);

        return { success: true, userId: user._id };
    },
});

/**
 * HARD subscription check - used before ANY AI call
 * Returns detailed error info for the frontend
 */
export const checkSubscriptionAccess = query({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            return {
                allowed: false,
                reason: "not_authenticated",
                message: "Please sign in to access AI features.",
            };
        }

        const user = await ctx.db
            .query("users")
            .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
            .first();

        if (!user) {
            return {
                allowed: false,
                reason: "no_user_record",
                message: "User account not found. Please complete registration.",
            };
        }

        // SUPERADMIN bypass - full access to all tools
        if (user.role === "SUPERADMIN") {
            return {
                allowed: true,
                plan: user.plan || "enterprise",
                subscriptionStatus: "active",
                isSuperAdmin: true,
            };
        }

        // Check subscription status
        const status = user.subscriptionStatus;
        if (!isSubscriptionValid(status)) {
            return {
                allowed: false,
                reason: "no_active_subscription",
                status: status ?? "none",
                message: "An active subscription is required to use AI features. Please subscribe to continue.",
            };
        }

        // Check if subscription has expired
        if (user.planExpiresAt && user.planExpiresAt < Date.now()) {
            return {
                allowed: false,
                reason: "subscription_expired",
                message: "Your subscription has expired. Please renew to continue using AI features.",
            };
        }

        return {
            allowed: true,
            plan: user.plan,
            subscriptionStatus: status,
        };
    },
});
