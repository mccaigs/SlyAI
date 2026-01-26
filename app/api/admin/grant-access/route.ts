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

// Grant temporary access to a user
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

        const { userId, plan, days, credits } = await req.json();

        if (!userId) {
            return NextResponse.json({ error: "userId required" }, { status: 400 });
        }

        const targetUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true },
        });

        if (!targetUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            return NextResponse.json({ error: "Admin user not found" }, { status: 404 });
        }

        const grantDays = days || 30;
        const grantPlan = plan || "pro";
        const grantCredits = credits || 100;
        const periodEnd = new Date();
        periodEnd.setDate(periodEnd.getDate() + grantDays);

        await prisma.subscription.upsert({
            where: { userId },
            create: {
                id: generateId(),
                userId,
                plan: grantPlan,
                status: "active",
                searchCreditsLimit: grantCredits,
                searchCreditsUsed: 0,
                currentPeriodEnd: periodEnd,
                updatedAt: new Date(),
            },
            update: {
                plan: grantPlan,
                status: "active",
                searchCreditsLimit: grantCredits,
                currentPeriodEnd: periodEnd,
            },
        });

        await logAdminAction(
            admin.id,
            "user.grant_access",
            "User",
            userId,
            `Granted ${grantDays}-day ${grantPlan} access to ${targetUser.email}`,
            { plan: grantPlan, days: grantDays, credits: grantCredits }
        );

        return NextResponse.json({
            success: true,
            granted: { plan: grantPlan, days: grantDays, credits: grantCredits },
        });
    } catch (error) {
        console.error("Admin grant access error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
