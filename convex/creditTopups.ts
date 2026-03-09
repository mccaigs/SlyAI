// convex/creditTopups.ts
// Credit top-up flow: Stripe one-time payment → credit grant
import { v } from "convex/values";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";

const TOPUP_PACKAGES = [
  { packageKey: "starter", label: "Starter Top-up", credits: 200, amountGbp: 200 },
  { packageKey: "standard", label: "Standard Top-up", credits: 600, amountGbp: 500 },
  { packageKey: "power", label: "Power Top-up", credits: 1500, amountGbp: 1000 },
  { packageKey: "ultimate", label: "Ultimate Top-up", credits: 3500, amountGbp: 2000 },
] as const;

type PackageKey = (typeof TOPUP_PACKAGES)[number]["packageKey"];

function isValidPackageKey(key: string): key is PackageKey {
  return TOPUP_PACKAGES.some((p) => p.packageKey === key);
}

/**
 * Get the top-up package catalogue.
 * Returns packages enriched with their Stripe Price IDs (if seeded).
 */
export const getTopupPackages = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const priceRows = await ctx.db.query("creditTopupPrices").collect();
    const priceByKey = new Map(priceRows.map((r) => [r.packageKey, r]));

    return TOPUP_PACKAGES.map((pkg) => ({
      ...pkg,
      stripePriceId: priceByKey.get(pkg.packageKey)?.stripePriceId ?? null,
    }));
  },
});

/**
 * Get the current user's top-up purchase history (last 20).
 */
export const getMyTopupHistory = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return null;

    const rows = await ctx.db
      .query("creditTopups")
      .withIndex("by_userId_createdAt", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(20);

    return rows;
  },
});

/**
 * Create a Stripe checkout session for a credit top-up.
 * Inserts a pending creditTopups row and returns the Stripe checkout URL.
 * This is a Convex action so it can call the Stripe HTTP API.
 */
export const createCreditTopup = action({
  args: {
    packageKey: v.string(),
    successUrl: v.optional(v.string()),
    cancelUrl: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ url: string; sessionId: string }> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be signed in");
    }

    if (!isValidPackageKey(args.packageKey)) {
      throw new Error(`Invalid package key: ${args.packageKey}`);
    }

    const pkg = TOPUP_PACKAGES.find((p) => p.packageKey === args.packageKey)!;

    // Resolve the Stripe Price ID from the catalogue
    const stripePriceId: string | null = await ctx.runQuery(
      internal.creditTopups.getStripePriceIdForPackage,
      { packageKey: args.packageKey }
    );

    if (!stripePriceId) {
      throw new Error(
        `Stripe price not configured for package "${args.packageKey}". Run "Seed Top-up Products" in admin first.`
      );
    }

    // Get user record to find Stripe customer ID
    const user = await ctx.runQuery(internal.creditTopups.getUserForTopup, {
      subject: identity.subject,
    });

    if (!user) {
      throw new Error("User record not found");
    }

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey) {
      throw new Error("STRIPE_SECRET_KEY not configured");
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const successUrl =
      args.successUrl ?? `${appUrl}/settings?topup=success`;
    const cancelUrl =
      args.cancelUrl ?? `${appUrl}/settings?topup=cancelled`;

    // Create Stripe checkout session via HTTP (Convex actions can call fetch)
    const params = new URLSearchParams({
      mode: "payment",
      "payment_method_types[0]": "card",
      "line_items[0][price]": stripePriceId,
      "line_items[0][quantity]": "1",
      success_url: successUrl,
      cancel_url: cancelUrl,
      "metadata[userId]": user.subject ?? identity.subject,
      "metadata[convexUserId]": user._id,
      "metadata[type]": "credit_topup",
      "metadata[packageKey]": args.packageKey,
      "metadata[credits]": String(pkg.credits),
    });

    if (user.stripeCustomerId) {
      params.set("customer", user.stripeCustomerId);
    }

    const stripeResponse = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );

    if (!stripeResponse.ok) {
      const errorBody = await stripeResponse.text();
      throw new Error(`Stripe API error: ${errorBody}`);
    }

    const session = (await stripeResponse.json()) as {
      id: string;
      url: string;
    };

    // Insert pending top-up record
    await ctx.runMutation(internal.creditTopups.insertPendingTopup, {
      userId: user._id,
      stripeSessionId: session.id,
      stripePriceId,
      packageKey: args.packageKey,
      credits: pkg.credits,
      amountGbp: pkg.amountGbp,
    });

    return { url: session.url, sessionId: session.id };
  },
});

/**
 * Internal query: get Stripe Price ID for a package key.
 */
export const getStripePriceIdForPackage = internalQuery({
  args: { packageKey: v.string() },
  handler: async (ctx, args): Promise<string | null> => {
    const row = await ctx.db
      .query("creditTopupPrices")
      .withIndex("by_packageKey", (q) => q.eq("packageKey", args.packageKey))
      .first();
    return row?.stripePriceId ?? null;
  },
});

/**
 * Internal query: get user record for top-up creation.
 */
export const getUserForTopup = internalQuery({
  args: { subject: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", args.subject))
      .first();
    return user ?? null;
  },
});

/**
 * Internal mutation: insert a pending top-up record.
 */
export const insertPendingTopup = internalMutation({
  args: {
    userId: v.id("users"),
    stripeSessionId: v.string(),
    stripePriceId: v.string(),
    packageKey: v.string(),
    credits: v.number(),
    amountGbp: v.number(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    // Idempotency: don't double-insert for the same session
    const existing = await ctx.db
      .query("creditTopups")
      .withIndex("by_stripeSessionId", (q) =>
        q.eq("stripeSessionId", args.stripeSessionId)
      )
      .first();

    if (existing) {
      return { inserted: false, id: existing._id };
    }

    const id = await ctx.db.insert("creditTopups", {
      userId: args.userId,
      stripeSessionId: args.stripeSessionId,
      stripePriceId: args.stripePriceId,
      packageKey: args.packageKey,
      credits: args.credits,
      amountGbp: args.amountGbp,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    return { inserted: true, id };
  },
});

/**
 * Public mutation: fulfil a credit top-up after Stripe webhook confirmation.
 * Called by the Stripe webhook handler via fetchMutation.
 * Idempotent — safe to call multiple times for the same session.
 */
export const fulfillCreditTopup = mutation({
  args: {
    stripeSessionId: v.string(),
    convexUserId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const topup = await ctx.db
      .query("creditTopups")
      .withIndex("by_stripeSessionId", (q) =>
        q.eq("stripeSessionId", args.stripeSessionId)
      )
      .first();

    if (!topup) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "ERROR",
          event: "topup.fulfill.not_found",
          stripeSessionId: args.stripeSessionId,
        })
      );
      throw new Error(`CreditTopup not found for session: ${args.stripeSessionId}`);
    }

    if (topup.status === "fulfilled") {
      return { fulfilled: false, reason: "already_fulfilled" };
    }

    // Apply credits to user
    await applyTopupCreditsToUser(ctx, topup.userId, topup.credits, topup.packageKey);

    await ctx.db.patch(topup._id, {
      status: "fulfilled",
      fulfilledAt: now,
      updatedAt: now,
    });

    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "INFO",
        event: "topup.fulfilled",
        topupId: topup._id,
        userId: topup.userId,
        packageKey: topup.packageKey,
        credits: topup.credits,
      })
    );

    return { fulfilled: true, credits: topup.credits };
  },
});

/**
 * Internal mutation: upsert a top-up price record (called by seedCreditTopupProducts).
 */
export const upsertTopupPrice = internalMutation({
  args: {
    packageKey: v.string(),
    label: v.string(),
    credits: v.number(),
    amountGbp: v.number(),
    stripePriceId: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const existing = await ctx.db
      .query("creditTopupPrices")
      .withIndex("by_packageKey", (q) => q.eq("packageKey", args.packageKey))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        stripePriceId: args.stripePriceId,
        label: args.label,
        credits: args.credits,
        amountGbp: args.amountGbp,
        updatedAt: now,
      });
      return { upserted: "updated", id: existing._id };
    }

    const id = await ctx.db.insert("creditTopupPrices", {
      packageKey: args.packageKey,
      label: args.label,
      credits: args.credits,
      amountGbp: args.amountGbp,
      stripePriceId: args.stripePriceId,
      createdAt: now,
      updatedAt: now,
    });

    return { upserted: "inserted", id };
  },
});

/**
 * Admin mutation: list recent top-ups.
 */
export const listTopups = query({
  args: {
    status: v.optional(
      v.union(v.literal("pending"), v.literal("fulfilled"), v.literal("failed"))
    ),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return null;
    }

    const limit = Math.min(args.limit ?? 50, 200);

    let q;
    if (args.status) {
      q = ctx.db
        .query("creditTopups")
        .withIndex("by_status_createdAt", (r) => r.eq("status", args.status!))
        .order("desc");
    } else {
      q = ctx.db.query("creditTopups").order("desc");
    }

    return q.take(limit);
  },
});

// ---------------------------------------------------------------------------
// Internal helper: apply top-up credits to user's onboardingData credit bucket
// Mirrors the pattern in referral/credits.ts
// ---------------------------------------------------------------------------

async function applyTopupCreditsToUser(
  ctx: any,
  userId: any,
  amount: number,
  packageKey: string
): Promise<void> {
  const user = await ctx.db.get(userId);
  if (!user) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "ERROR",
        event: "topup.apply_credits.user_not_found",
        userId,
      })
    );
    return;
  }

  const now = Date.now();

  const existingData =
    (user.onboardingData as Record<string, unknown> | undefined) ?? {};
  const existingBucket =
    (existingData.creditBucket as Record<string, unknown> | undefined) ?? {};
  const existingGrants = (existingBucket.bonusGrants as unknown[]) ?? [];

  const newGrant = {
    id: `topup_${now}_${Math.random().toString(36).slice(2, 9)}`,
    source: "topup",
    packageKey,
    amount,
    remaining: amount,
    awardedAt: now,
    expiresAt: null,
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
