import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role === "admin" || user?.role === "superadmin";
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
        const body = await req.json();

        const existingPlan = await prisma.plan.findUnique({
            where: { id },
        });

        if (!existingPlan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        const updatedPlan = await prisma.plan.update({
            where: { id },
            data: {
                name: body.name,
                monthlyPriceGbp: body.monthlyPriceGbp,
                limits: body.limits,
                features: body.features || existingPlan.features,
                isActive: body.isActive,
                isHighlighted: body.isHighlighted,
                displayOrder: body.displayOrder,
            },
        });

        // Log the action
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (admin) {
            await prisma.adminAuditLog.create({
                data: {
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
