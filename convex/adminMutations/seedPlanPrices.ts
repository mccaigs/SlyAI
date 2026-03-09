import { mutation } from "../_generated/server";

/**
 * One-time seed mutation to import Plan + PlanPrice data from Prisma exports.
 * Safe to re-run: upserts plans by slug, clears and re-inserts prices.
 */
export const seedPlanPrices = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const matrixFeatureSlugs = [
      "chat",
      "agents",
      "deep_search",
      "workspaces",
      "plagiarism_check",
      "create_images",
    ] as const;

    const defaultLimitsByPlan: Record<
      string,
      {
        chatResponsesPerMonth: number;
        agentInvocationsPerMonth: number;
        fileUploadsPerMonth: number;
        storageLimitMb: number;
        deepSearchEnabled: boolean;
      }
    > = {
      pro: {
        chatResponsesPerMonth: 200,
        agentInvocationsPerMonth: 75,
        fileUploadsPerMonth: 20,
        storageLimitMb: 150,
        deepSearchEnabled: false,
      },
      elite: {
        chatResponsesPerMonth: 600,
        agentInvocationsPerMonth: 250,
        fileUploadsPerMonth: 80,
        storageLimitMb: 750,
        deepSearchEnabled: true,
      },
      ultimate: {
        chatResponsesPerMonth: 1500,
        agentInvocationsPerMonth: 700,
        fileUploadsPerMonth: 250,
        storageLimitMb: 2000,
        deepSearchEnabled: true,
      },
    };

    // Plan data from Plan.json export
    const planData = [
      {
        slug: "pro",
        name: "Pro",
        description: "Perfect for students needing lightweight help",
        isHighlighted: false,
        isFairUse: false,
        displayOrder: 1,
        monthlyCredits: 800,
      },
      {
        slug: "elite",
        name: "Elite",
        description: "Ideal for heavy coursework and serious research",
        isHighlighted: true,
        isFairUse: false,
        displayOrder: 2,
        monthlyCredits: 2000,
      },
      {
        slug: "ultimate",
        name: "Ultimate",
        description: "Best for advanced projects and extended context support",
        isHighlighted: false,
        isFairUse: false,
        displayOrder: 3,
        monthlyCredits: 4000,
      },
    ];

    // Upsert plans by slug
    let plansInserted = 0;
    let plansSkipped = 0;
    let plansUpdated = 0;
    for (const plan of planData) {
      const existing = await ctx.db
        .query("plans")
        .withIndex("by_slug", (q) => q.eq("slug", plan.slug))
        .first();

      if (existing) {
        const needsUpdate =
          existing.monthlyCredits !== plan.monthlyCredits ||
          existing.name !== plan.name ||
          existing.description !== plan.description ||
          existing.displayOrder !== plan.displayOrder ||
          existing.isHighlighted !== plan.isHighlighted;

        if (needsUpdate) {
          await ctx.db.patch(existing._id, {
            name: plan.name,
            description: plan.description,
            isHighlighted: plan.isHighlighted,
            displayOrder: plan.displayOrder,
            monthlyCredits: plan.monthlyCredits,
            updatedAt: now,
          });
          plansUpdated++;
        }
        plansSkipped++;
        continue;
      }

      await ctx.db.insert("plans", {
        slug: plan.slug,
        name: plan.name,
        brand: "studentlyai",
        isActive: true,
        isHighlighted: plan.isHighlighted,
        displayOrder: plan.displayOrder,
        description: plan.description,
        isFairUse: plan.isFairUse,
        isPublic: true,
        monthlyCredits: plan.monthlyCredits,
        createdAt: now,
        updatedAt: now,
      });
      plansInserted++;
    }

    // Deactivate any non-canonical plans so only the seeded matrix plans remain active/public.
    const canonicalPlanSlugs = new Set(planData.map((plan) => plan.slug));
    const existingPlans = await ctx.db.query("plans").collect();
    for (const existingPlan of existingPlans) {
      if (canonicalPlanSlugs.has(existingPlan.slug)) {
        continue;
      }
      await ctx.db.patch(existingPlan._id, {
        isActive: false,
        isPublic: false,
        isHighlighted: false,
        updatedAt: now,
      });
    }

    // Price data from PlanPrice.json export (amount in smallest currency unit)
    const priceData = [
      { slug: "pro", currency: "GBP", amount: 1900 },
      { slug: "pro", currency: "USD", amount: 2400 },
      { slug: "pro", currency: "EUR", amount: 2200 },
      { slug: "elite", currency: "GBP", amount: 3900 },
      { slug: "elite", currency: "USD", amount: 5000 },
      { slug: "elite", currency: "EUR", amount: 4600 },
      { slug: "ultimate", currency: "GBP", amount: 5900 },
      { slug: "ultimate", currency: "USD", amount: 7500 },
      { slug: "ultimate", currency: "EUR", amount: 6900 },
    ];

    // Clear existing planPrices (idempotent re-run)
    const existingPrices = await ctx.db.query("planPrices").collect();
    for (const row of existingPrices) {
      await ctx.db.delete(row._id);
    }

    let pricesInserted = 0;
    for (const entry of priceData) {
      await ctx.db.insert("planPrices", {
        planSlug: entry.slug,
        currency: entry.currency,
        amount: entry.amount,
        createdAt: now,
        updatedAt: now,
      });
      pricesInserted++;
    }

    // Seed baseline planFeatures rows for matrix editing.
    let featuresInserted = 0;
    let featuresUpdated = 0;
    for (const plan of planData) {
      for (const featureSlug of matrixFeatureSlugs) {
        const existingFeature = await ctx.db
          .query("planFeatures")
          .withIndex("by_planSlug_featureSlug", (q) =>
            q.eq("planSlug", plan.slug).eq("featureSlug", featureSlug),
          )
          .first();

        if (existingFeature) {
          if (!existingFeature.enabled) {
            await ctx.db.patch(existingFeature._id, {
              enabled: true,
              updatedAt: now,
            });
            featuresUpdated++;
          }
          continue;
        }

        await ctx.db.insert("planFeatures", {
          planSlug: plan.slug,
          featureSlug,
          enabled: true,
          createdAt: now,
          updatedAt: now,
        });
        featuresInserted++;
      }
    }

    // Seed baseline planLimits rows for matrix editing.
    let limitsInserted = 0;
    let limitsUpdated = 0;
    for (const plan of planData) {
      const defaults = defaultLimitsByPlan[plan.slug];
      const existingRows = await ctx.db
        .query("planLimits")
        .withIndex("by_planSlug", (q) => q.eq("planSlug", plan.slug))
        .collect();
      const existing = existingRows.sort((a, b) => b.updatedAt - a.updatedAt)[0];

      if (existing) {
        const needsUpdate =
          existing.chatResponsesPerMonth !== defaults.chatResponsesPerMonth ||
          existing.agentInvocationsPerMonth !== defaults.agentInvocationsPerMonth ||
          existing.fileUploadsPerMonth !== defaults.fileUploadsPerMonth ||
          existing.storageLimitMb !== defaults.storageLimitMb ||
          existing.deepSearchEnabled !== defaults.deepSearchEnabled;

        if (needsUpdate) {
          await ctx.db.patch(existing._id, {
            ...defaults,
            updatedAt: now,
          });
          limitsUpdated++;
        }
        continue;
      }

      await ctx.db.insert("planLimits", {
        planSlug: plan.slug,
        ...defaults,
        createdAt: now,
        updatedAt: now,
      });
      limitsInserted++;
    }

    return {
      success: true,
      plans: { inserted: plansInserted, updated: plansUpdated, skipped: plansSkipped },
      prices: { inserted: pricesInserted, deleted: existingPrices.length },
      features: { inserted: featuresInserted, updated: featuresUpdated },
      limits: { inserted: limitsInserted, updated: limitsUpdated },
    };
  },
});
