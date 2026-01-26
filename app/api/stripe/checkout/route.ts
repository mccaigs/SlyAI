import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { stripe } from "@/lib/stripe";
import { absoluteUrl } from "@/lib/utils";
import { prisma } from "@/lib/prisma";

interface CheckoutRequest {
    plan: string; // Plan slug (e.g., "pro", "elite")
    currency?: string; // Currency code (e.g., "GBP", "USD", "EUR")
}

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user || !session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { plan, currency = "GBP" } = (await req.json()) as CheckoutRequest;

        if (!plan) {
            return NextResponse.json({ error: "Plan is required" }, { status: 400 });
        }

        // Fetch plan from database
        const dbPlan = await prisma.plan.findUnique({
            where: { slug: plan },
            include: {
                planPrices: true,
            },
        });

        if (!dbPlan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        if (!dbPlan.isActive) {
            return NextResponse.json({ error: "Plan is not active" }, { status: 400 });
        }

        if (!dbPlan.isPublic) {
            return NextResponse.json({ error: "Plan is not available for purchase" }, { status: 400 });
        }

        // Find price for requested currency, fallback to GBP
        const planPrice = dbPlan.planPrices.find((p) => p.currency === currency) ||
                          dbPlan.planPrices.find((p) => p.currency === "GBP");

        if (!planPrice) {
            return NextResponse.json({ error: "No price available for this plan" }, { status: 400 });
        }

        if (!planPrice.stripePriceId) {
            return NextResponse.json({ error: "Stripe Price ID not configured for this plan/currency" }, { status: 500 });
        }

        // Get user from DB to check for existing customer ID
        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: { Subscription: true },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        // If already subscribed to this plan, redirect to portal?
        // Or let them manage it there. This route is typically for NEW subscriptions.

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "subscription",
            customer: user.Subscription?.stripeCustomerId ?? undefined,
            // If we don't have a customer ID, Stripe creates one.
            // We should pass email if creating new customer
            customer_email: user.Subscription?.stripeCustomerId ? undefined : user.email,
            line_items: [
                {
                    price: planPrice.stripePriceId,
                    quantity: 1,
                },
            ],
            success_url: absoluteUrl("/payment/success"),
            cancel_url: absoluteUrl("/pricing"),
            metadata: {
                userId: user.id,
                planSlug: dbPlan.slug,
                currency: planPrice.currency,
            },
        });

        return NextResponse.json({ url: checkoutSession.url });

    } catch (error) {
        console.error("Stripe checkout error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
