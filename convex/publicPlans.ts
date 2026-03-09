import { query } from "./_generated/server";
import { v } from "convex/values";

const ACTIVE_PUBLIC_PLAN_SLUGS = new Set(["pro", "elite", "ultimate"]);

/**
 * Public query: list active, public plans with prices.
 * No auth required - used by the pricing page.
 */
export const getPublicPlans = query({
  args: {
    currency: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const requestedCurrency = args.currency ?? "GBP";

    // Fetch active, public plans sorted by display order
    const plans = await ctx.db
      .query("plans")
      .withIndex("by_displayOrder")
      .collect();

    // Only expose the active paid tiers in public pricing.
    const publicPlans = plans.filter(
      (p) =>
        p.isActive &&
        p.isPublic &&
        ACTIVE_PUBLIC_PLAN_SLUGS.has(p.slug.toLowerCase()),
    );

    // Fetch all prices in one pass
    const allPrices = await ctx.db.query("planPrices").collect();

    // Build a lookup: planSlug -> prices[]
    const pricesBySlug = new Map<
      string,
      { currency: string; amount: number; displayPrice: string }[]
    >();

    for (const price of allPrices) {
      const list = pricesBySlug.get(price.planSlug) ?? [];
      list.push({
        currency: price.currency,
        amount: price.amount,
        displayPrice: formatPrice(price.amount, price.currency),
      });
      pricesBySlug.set(price.planSlug, list);
    }

    return {
      plans: publicPlans.map((plan) => {
        const prices = pricesBySlug.get(plan.slug) ?? [];
        const selectedPrice =
          prices.find((p) => p.currency === requestedCurrency) ??
          prices.find((p) => p.currency === "GBP") ??
          prices[0] ??
          null;

        return {
          id: plan._id,
          slug: plan.slug,
          name: plan.name,
          description: plan.description ?? null,
          isHighlighted: plan.isHighlighted,
          isFairUse: plan.isFairUse,
          displayOrder: plan.displayOrder,
          prices,
          selectedPrice,
        };
      }),
      currency: requestedCurrency,
    };
  },
});

/** Format smallest-unit amount into a human-readable price string. */
function formatPrice(amount: number, currency: string): string {
  const major = amount / 100;
  const symbols: Record<string, string> = {
    GBP: "\u00A3",
    USD: "$",
    EUR: "\u20AC",
  };
  const symbol = symbols[currency] ?? `${currency} `;
  return `${symbol}${major.toFixed(2)}`;
}
