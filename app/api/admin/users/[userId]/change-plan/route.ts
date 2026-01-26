import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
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
            id: generateId(),
            adminId,
            action,
            targetType,
            targetId,
            summary,
            metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : undefined,
        },
    });
}

/**
 * POST /api/admin/users/[userId]/change-plan
 * 
 * Admin-only endpoint to change a user's plan.
 * Bypasses Stripe billing - this is an admin override.
 */
export async function POST(
    req: Request,
    { params }: { params: Promise<{ userId: string }> }
) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { userId } = await params;
        const { planId } = await req.json();

        if (!planId) {
            return NextResponse.json({ error: "planId is required" }, { status: 400 });
        }

        // Get admin user
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            return NextResponse.json({ error: "Admin user not found" }, { status: 404 });
        }

        // Get target user with current subscription
        const targetUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                Subscription: true,
            },
        });

        if (!targetUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        // Get the new plan
        const newPlan = await prisma.plan.findUnique({
            where: { id: planId },
            include: {
                planPrices: true,
                planLimits: true,
            },
        });

        if (!newPlan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Get old plan info for audit log
        const oldPlanSlug = targetUser.Subscription?.plan || "free";
        const oldPlan = await prisma.plan.findFirst({
            where: { slug: oldPlanSlug },
            select: { id: true, name: true, slug: true },
        });

        // Prevent no-op changes
        if (newPlan.slug === oldPlanSlug) {
            return NextResponse.json(
                { error: "User is already on this plan" },
                { status: 400 }
            );
        }

        // Calculate new billing period (admin override = immediate activation)
        const now = new Date();
        const periodEnd = new Date(now);
        periodEnd.setMonth(periodEnd.getMonth() + 1);

        // Update or create subscription
        if (targetUser.Subscription) {
            await prisma.subscription.update({
                where: { userId },
                data: {
                    plan: newPlan.slug,
                    status: "active",
                    currentPeriodStart: now,
                    currentPeriodEnd: periodEnd,
                    cancelAtPeriodEnd: false,
                    updatedAt: now,
                },
            });
        } else {
            await prisma.subscription.create({
                data: {
                    id: generateId(),
                    userId,
                    plan: newPlan.slug,
                    status: "active",
                    currentPeriodStart: now,
                    currentPeriodEnd: periodEnd,
                    updatedAt: now,
                },
            });
        }

        // Reset usage for new billing period to align with new plan
        // Use type assertion since UserUsage may not be in generated client yet
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const existingUsage = await (prisma as any).userUsage.findUnique({
                where: { userId },
            });

            if (existingUsage) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (prisma as any).userUsage.update({
                    where: { userId },
                    data: {
                        periodStart: now,
                        periodEnd: periodEnd,
                        fileUploadsUsed: 0,
                        academicRunsUsed: 0,
                        plagiarismChecksUsed: 0,
                        studyPlansUsed: 0,
                        agentInvocationsUsed: 0,
                        groupAiInteractionsUsed: 0,
                        styleAnalysisUsed: 0,
                        searchCreditsUsed: 0,
                        chatResponsesUsed: 0,
                        lastResetAt: now,
                    },
                });
            }
        } catch (usageError) {
            // UserUsage table may not exist yet - continue without resetting
            console.warn("Could not reset user usage:", usageError);
        }

        // Log the admin action
        await logAdminAction(
            admin.id,
            "user.change_plan",
            "User",
            userId,
            `Changed plan for ${targetUser.email}: ${oldPlanSlug} → ${newPlan.slug}`,
            {
                targetUserId: userId,
                targetUserEmail: targetUser.email,
                oldPlanId: oldPlan?.id || null,
                oldPlanSlug,
                oldPlanName: oldPlan?.name || "Free",
                newPlanId: newPlan.id,
                newPlanSlug: newPlan.slug,
                newPlanName: newPlan.name,
                adminOverride: true,
                timestamp: now.toISOString(),
            }
        );

        // Return updated user with new subscription
        const updatedUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                Subscription: true,
            },
        });

        return NextResponse.json({
            success: true,
            user: {
                id: updatedUser?.id,
                email: updatedUser?.email,
                name: updatedUser?.name,
            },
            subscription: {
                plan: updatedUser?.Subscription?.plan,
                status: updatedUser?.Subscription?.status,
                currentPeriodStart: updatedUser?.Subscription?.currentPeriodStart,
                currentPeriodEnd: updatedUser?.Subscription?.currentPeriodEnd,
            },
            change: {
                from: oldPlanSlug,
                to: newPlan.slug,
            },
        });
    } catch (error) {
        console.error("Change plan error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * GET /api/admin/users/[userId]/change-plan
 * 
 * Get available plans for the change plan modal
 */
export async function GET(
    req: Request,
    { params }: { params: Promise<{ userId: string }> }
) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { userId } = await params;

        // Get target user with current subscription
        const targetUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                Subscription: true,
            },
        });

        if (!targetUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        // Get all active plans
        const plans = await prisma.plan.findMany({
            where: { isActive: true },
            include: {
                planPrices: {
                    orderBy: { currency: "asc" },
                },
                planLimits: true,
            },
            orderBy: { displayOrder: "asc" },
        });

        return NextResponse.json({
            user: {
                id: targetUser.id,
                email: targetUser.email,
                name: targetUser.name,
                currentPlan: targetUser.Subscription?.plan || "free",
            },
            plans: plans.map((plan) => ({
                id: plan.id,
                slug: plan.slug,
                name: plan.name,
                description: plan.description,
                isHighlighted: plan.isHighlighted,
                isFairUse: plan.isFairUse,
                prices: plan.planPrices.map((price) => ({
                    currency: price.currency,
                    amount: price.amount,
                })),
                limits: plan.planLimits
                    ? {
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          chatResponsesPerMonth: (plan.planLimits as any).chatResponsesPerMonth ?? 0,
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          fileUploadsPerMonth: (plan.planLimits as any).fileUploadsPerMonth ?? 0,
                          maxFiles: plan.planLimits.maxFiles ?? 0,
                      }
                    : null,
            })),
        });
    } catch (error) {
        console.error("Get plans error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
