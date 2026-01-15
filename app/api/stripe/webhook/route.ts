import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { PLANS } from "@/lib/subscription";
import { generateId } from "@/lib/id-utils";
import type { SubscriptionPlan } from "@/lib/ai/models";
import Stripe from "stripe";

const getPlanFromPriceId = (priceId: string): SubscriptionPlan | null => {
    for (const [plan, config] of Object.entries(PLANS)) {
        if (config.priceId === priceId) {
            return plan as SubscriptionPlan;
        }
    }
    return null;
};

export async function POST(req: Request) {
    const body = await req.text();
    const headersList = await headers();
    const signature = headersList.get("Stripe-Signature") as string;

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(
            body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET!
        );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
        console.error(`Webhook signature verification failed: ${error.message}`);
        return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
    }

    const session = event.data.object as Stripe.Checkout.Session;

    if (event.type === "checkout.session.completed") {
        const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
        );

        if (!session?.metadata?.userId) {
            return new NextResponse("User ID is required", { status: 400 });
        }

        const plan = session.metadata.plan as SubscriptionPlan;
        // Or fallback to price lookup if metadata missing?
        // const plan = getPlanFromPriceId(subscription.items.data[0].price.id)

        await prisma.subscription.upsert({
            where: { userId: session.metadata.userId },
            create: {
                id: generateId(),
                userId: session.metadata.userId,
                stripeSubscriptionId: subscription.id,
                stripeCustomerId: subscription.customer as string,
                stripePriceId: subscription.items.data[0].price.id,
                plan: plan || "free",
                status: subscription.status,
                currentPeriodEnd: new Date(subscription.current_period_end * 1000),
                // Set limits based on plan
                searchCreditsLimit: PLANS[plan as keyof typeof PLANS]?.credits ?? 0,
                updatedAt: new Date(),
            },
            update: {
                stripeSubscriptionId: subscription.id,
                stripeCustomerId: subscription.customer as string,
                stripePriceId: subscription.items.data[0].price.id,
                plan: plan || "free",
                status: subscription.status,
                currentPeriodEnd: new Date(subscription.current_period_end * 1000),
                searchCreditsLimit: PLANS[plan as keyof typeof PLANS]?.credits ?? 0,
            }
        });
    }

    if (event.type === "customer.subscription.updated") {
        const subscription = event.data.object as Stripe.Subscription;
        const priceId = subscription.items.data[0].price.id;
        const plan = getPlanFromPriceId(priceId);

        if (!plan) {
            console.warn(`Unknown price ID in webhook: ${priceId}`);
        }

        // We need to find the user by stripCustomerId
        const dbSub = await prisma.subscription.findUnique({
            where: { stripeCustomerId: subscription.customer as string }
        });

        if (dbSub) {
            await prisma.subscription.update({
                where: { stripeCustomerId: subscription.customer as string },
                data: {
                    status: subscription.status,
                    stripePriceId: priceId,
                    plan: plan || dbSub.plan, // Keep existing if unknown, or maybe fallback
                    currentPeriodEnd: new Date(subscription.current_period_end * 1000),
                    // Update limits if plan changed
                    ...(plan ? { searchCreditsLimit: PLANS[plan as keyof typeof PLANS]?.credits } : {})
                }
            });
        }
    }

    if (event.type === "customer.subscription.deleted") {
        const subscription = event.data.object as Stripe.Subscription;

        await prisma.subscription.update({
            where: { stripeCustomerId: subscription.customer as string },
            data: {
                status: "cancelled",
                plan: "free", // Revert to restricted free
                searchCreditsLimit: 0,
            }
        });
    }

    return new NextResponse(null, { status: 200 });
}
