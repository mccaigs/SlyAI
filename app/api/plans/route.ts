import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/plans - Fetch public plans for pricing page
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const currency = searchParams.get("currency")?.toUpperCase() || "GBP";

    // Fetch public, active plans with prices
    const plans = await prisma.plan.findMany({
      where: {
        isPublic: true,
        isActive: true,
      },
      orderBy: { displayOrder: "asc" },
      include: {
        planPrices: {
          orderBy: { currency: "asc" },
        },
      },
    });

    // Format plans for frontend
    const formattedPlans = plans.map((plan) => {
      // Find price for requested currency, fallback to GBP
      const price = plan.planPrices.find((p) => p.currency === currency) ||
                    plan.planPrices.find((p) => p.currency === "GBP");

      return {
        id: plan.id,
        slug: plan.slug,
        name: plan.name,
        description: plan.description,
        isHighlighted: plan.isHighlighted,
        isFairUse: plan.isFairUse,
        displayOrder: plan.displayOrder,
        prices: plan.planPrices.map((p) => ({
          currency: p.currency,
          amount: p.amount,
          displayPrice: `${getCurrencySymbol(p.currency)}${(p.amount / 100).toFixed(2)}`,
        })),
        selectedPrice: price ? {
          currency: price.currency,
          amount: price.amount,
          displayPrice: `${getCurrencySymbol(price.currency)}${(price.amount / 100).toFixed(2)}`,
        } : null,
      };
    });

    return NextResponse.json({ plans: formattedPlans, currency });
  } catch (error) {
    console.error("[API] Failed to fetch plans:", error);
    return NextResponse.json(
      { error: "Failed to fetch plans" },
      { status: 500 }
    );
  }
}

function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    GBP: "£",
    USD: "$",
    EUR: "€",
  };
  return symbols[currency] || currency;
}
