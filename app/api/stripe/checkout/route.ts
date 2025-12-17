import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { absoluteUrl } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import type { SubscriptionPlan } from "@/lib/ai/models";

interface CheckoutRequest {
    plan: SubscriptionPlan;
    period?: "monthly"; // extensible
}

// Map plan names to env variable keys for lookup
const PLAN_ENV_KEYS: Record<string, string> = {
    basic: "STRIPE_PRICE_BASIC",
    pro: "STRIPE_PRICE_PRO",
    elite: "STRIPE_PRICE_ELITE",
    vip: "STRIPE_PRICE_VIP",
    max: "STRIPE_PRICE_MAX",
};

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user || !session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { plan } = (await req.json()) as CheckoutRequest;

        if (!plan || !PLAN_ENV_KEYS[plan]) {
            return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
        }

        const priceId = process.env[PLAN_ENV_KEYS[plan]];
        if (!priceId) {
            return NextResponse.json({ error: "Price ID not configured" }, { status: 500 });
        }

        // Get user from DB to check for existing customer ID
        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: { subscription: true },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        // If already subscribed to this plan, redirect to portal? 
        // Or let them manage it there. This route is typically for NEW subscriptions.

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "subscription",
            customer: user.subscription?.stripeCustomerId ?? undefined,
            // If we don't have a customer ID, Stripe creates one.
            // We should pass email if creating new customer
            customer_email: user.subscription?.stripeCustomerId ? undefined : user.email,
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: absoluteUrl("/payment/success"),
            cancel_url: absoluteUrl("/pricing"),
            metadata: {
                userId: user.id,
                plan: plan,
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
