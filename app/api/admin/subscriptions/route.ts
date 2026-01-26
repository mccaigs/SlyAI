import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { generateId } from "@/lib/id-utils";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

async function logAdminAction(
    adminId: string,
    action: string,
    targetType: string,
    targetId: string,
    summary: string,
    metadata?: object
) {
    await prisma.adminAuditLog.create({
        data: {
            id: generateId(), // WORKAROUND: Remove after Prisma regeneration
            adminId,
            action,
            targetType,
            targetId,
            summary,
            metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : undefined,
        },
    });
}

// Cancel a subscription
export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { userId, action } = await req.json();

        if (!userId || action !== "cancel") {
            return NextResponse.json({ error: "userId and action='cancel' required" }, { status: 400 });
        }

        const subscription = await prisma.subscription.findUnique({
            where: { userId },
            include: {
                User: { select: { email: true } },
            },
        });

        if (!subscription) {
            return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
        }

        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            return NextResponse.json({ error: "Admin user not found" }, { status: 404 });
        }

        // Cancel in Stripe if exists
        if (subscription.stripeSubscriptionId) {
            try {
                await stripe.subscriptions.cancel(subscription.stripeSubscriptionId);
            } catch (stripeError) {
                console.error("Stripe cancellation error:", stripeError);
                // Continue with DB update even if Stripe fails
            }
        }

        // Update local subscription
        await prisma.subscription.update({
            where: { userId },
            data: {
                status: "cancelled",
                plan: "free",
                searchCreditsLimit: 0,
            },
        });

        await logAdminAction(
            admin.id,
            "subscription.cancel",
            "Subscription",
            subscription.id,
            `Cancelled subscription for ${subscription.User.email}`,
            { previousPlan: subscription.plan, stripeSubId: subscription.stripeSubscriptionId }
        );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Admin subscription action error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
