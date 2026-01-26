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

interface PlanPriceUpdate {
    id?: string;
    currency: string;
    amount: number;
    stripePriceId: string | null;
}

interface UpdatePlanRequest {
    name: string;
    description: string;
    isActive: boolean;
    isPublic: boolean;
    isHighlighted: boolean;
    isFairUse: boolean;
    displayOrder: number;
    prices: PlanPriceUpdate[];
}

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, context: RouteContext) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id } = await context.params;
        const body: UpdatePlanRequest = await req.json();

        const existingPlan = await prisma.plan.findUnique({
            where: { id },
        });

        if (!existingPlan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Update plan
        const updatedPlan = await prisma.plan.update({
            where: { id },
            data: {
                name: body.name,
                description: body.description,
                isActive: body.isActive,
                isPublic: body.isPublic,
                isHighlighted: body.isHighlighted,
                isFairUse: body.isFairUse,
                displayOrder: body.displayOrder,
            },
        });

        // Update prices
        for (const priceData of body.prices) {
            if (priceData.id) {
                // Update existing price
                await prisma.planPrice.update({
                    where: { id: priceData.id },
                    data: {
                        amount: priceData.amount,
                        stripePriceId: priceData.stripePriceId,
                    },
                });
            } else {
                // Create new price
                await prisma.planPrice.create({
                    data: {
                        planId: id,
                        currency: priceData.currency,
                        amount: priceData.amount,
                        stripePriceId: priceData.stripePriceId,
                    },
                });
            }
        }

        // Log the action
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (admin) {
            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(),
                    adminId: admin.id,
                    action: "plan.update",
                    targetType: "Plan",
                    targetId: id,
                    summary: `Updated plan "${existingPlan.name}"`,
                    metadata: JSON.parse(JSON.stringify({ changes: body })),
                },
            });
        }

        return NextResponse.json({ success: true, plan: updatedPlan });
    } catch (error) {
        console.error("Plan update error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(req: Request, context: RouteContext) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id } = await context.params;

        const existingPlan = await prisma.plan.findUnique({
            where: { id },
        });

        if (!existingPlan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        await prisma.plan.delete({
            where: { id },
        });

        // Log the action
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (admin) {
            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(), // WORKAROUND: Remove after Prisma regeneration
                    adminId: admin.id,
                    action: "plan.delete",
                    targetType: "Plan",
                    targetId: id,
                    summary: `Deleted plan "${existingPlan.name}"`,
                },
            });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Plan delete error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
