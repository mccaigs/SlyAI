// convex/adminMutations/seedCreditTopupProducts.ts
// Admin action to create Stripe one-time payment products/prices for credit top-ups
// and store the resulting Price IDs in the creditTopupPrices table.
import { action } from "../_generated/server";
import { internal } from "../_generated/api";

const TOPUP_PACKAGES = [
  { packageKey: "starter", label: "Starter Top-up", credits: 200, amountGbp: 200 },
  { packageKey: "standard", label: "Standard Top-up", credits: 600, amountGbp: 500 },
  { packageKey: "power", label: "Power Top-up", credits: 1500, amountGbp: 1000 },
  { packageKey: "ultimate", label: "Ultimate Top-up", credits: 3500, amountGbp: 2000 },
] as const;

/**
 * Admin action: seed Stripe products + prices for credit top-up packages.
 * Idempotent — skips packages that already have a stripePriceId stored.
 * Creates a Stripe Product + one-time GBP Price for each package.
 */
export const seedCreditTopupProducts = action({
  args: {},
  handler: async (ctx): Promise<{
    success: boolean;
    results: Array<{ packageKey: string; status: string; stripePriceId?: string }>;
  }> => {
    // Auth check — actions use ctx.auth directly
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be signed in");
    }
    const callerUser = await ctx.runQuery(internal.creditTopups.getUserForTopup, {
      subject: identity.subject,
    });
    if (!callerUser || (callerUser.role !== "ADMIN" && callerUser.role !== "SUPERADMIN")) {
      throw new Error("Unauthorized: Admin role required");
    }

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey) {
      throw new Error("STRIPE_SECRET_KEY not configured");
    }

    const results: Array<{ packageKey: string; status: string; stripePriceId?: string }> = [];

    for (const pkg of TOPUP_PACKAGES) {
      // Check if already seeded
      const existing: string | null = await ctx.runQuery(
        internal.creditTopups.getStripePriceIdForPackage,
        { packageKey: pkg.packageKey }
      );

      if (existing) {
        results.push({ packageKey: pkg.packageKey, status: "skipped", stripePriceId: existing });
        continue;
      }

      // Create Stripe Product
      const productParams = new URLSearchParams({
        name: pkg.label,
        "metadata[packageKey]": pkg.packageKey,
        "metadata[credits]": String(pkg.credits),
        "metadata[type]": "credit_topup",
      });

      const productResponse = await fetch("https://api.stripe.com/v1/products", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: productParams.toString(),
      });

      if (!productResponse.ok) {
        const err = await productResponse.text();
        throw new Error(`Stripe product creation failed for ${pkg.packageKey}: ${err}`);
      }

      const product = (await productResponse.json()) as { id: string };

      // Create Stripe Price (one-time, GBP)
      const priceParams = new URLSearchParams({
        product: product.id,
        unit_amount: String(pkg.amountGbp),
        currency: "gbp",
        "metadata[packageKey]": pkg.packageKey,
        "metadata[credits]": String(pkg.credits),
        "metadata[type]": "credit_topup",
      });

      const priceResponse = await fetch("https://api.stripe.com/v1/prices", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: priceParams.toString(),
      });

      if (!priceResponse.ok) {
        const err = await priceResponse.text();
        throw new Error(`Stripe price creation failed for ${pkg.packageKey}: ${err}`);
      }

      const price = (await priceResponse.json()) as { id: string };

      // Store in Convex
      await ctx.runMutation(internal.creditTopups.upsertTopupPrice, {
        packageKey: pkg.packageKey,
        label: pkg.label,
        credits: pkg.credits,
        amountGbp: pkg.amountGbp,
        stripePriceId: price.id,
      });

      results.push({ packageKey: pkg.packageKey, status: "created", stripePriceId: price.id });
    }

    return { success: true, results };
  },
});
