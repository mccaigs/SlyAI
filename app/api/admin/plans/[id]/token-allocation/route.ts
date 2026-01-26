import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/convex-auth-server";
import { generateId } from "@/lib/id-utils";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

// GET /api/admin/plans/[id]/token-allocation
// Fetch token allocation settings for a plan
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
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

        // Check admin role properly using the session user or DB lookup if needed
        // Assuming session.user.role is not available on the default session type unless customized
        // Best practice: verify against DB or ensure session typing is correct

        // Quick verification: auth() returns session, verify user exists


        const { id } = await params;

        // Fetch or create PlanLimits
        let planLimits = await prisma.planLimits.findUnique({
            where: { planId: id },
        });

        if (!planLimits) {
            // Create default plan limits if none exist
            planLimits = await prisma.planLimits.create({
                data: {
                    id: generateId(),
                    planId: id,
                    tokenAllocationMode: "total_pool",
                    tokenRefillDay: 1,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any,
            });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pl = planLimits as any;
        const allocation = {
            mode: (pl.tokenAllocationMode || "total_pool") as "total_pool" | "per_model",
            totalMonthlyTokens: pl.totalMonthlyTokens,
            totalDailyTokens: pl.totalDailyTokens,
            tokenRefillDay: pl.tokenRefillDay || 1,
        };

        console.log("[token-allocation GET] Returning:", allocation);

        return NextResponse.json({ allocation });
    } catch (error) {
        console.error("Error fetching token allocation:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

// POST /api/admin/plans/[id]/token-allocation
// Update token allocation settings
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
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

        const { id } = await params;
        const body = await req.json();
        const { mode, totalMonthlyTokens, totalDailyTokens, tokenRefillDay } = body;

        console.log("[token-allocation POST] Received:", { mode, totalMonthlyTokens, totalDailyTokens, tokenRefillDay });

        // Validation
        if (!mode || !["total_pool", "per_model"].includes(mode)) {
            return NextResponse.json(
                { error: "Invalid mode. Must be 'total_pool' or 'per_model'" },
                { status: 400 }
            );
        }

        if (tokenRefillDay && (tokenRefillDay < 1 || tokenRefillDay > 28)) {
            return NextResponse.json(
                { error: "tokenRefillDay must be between 1 and 28" },
                { status: 400 }
            );
        }

        // Explicitly parse and validate numeric values
        const parsedMonthly = totalMonthlyTokens !== null && totalMonthlyTokens !== "" ? Math.max(0, parseInt(String(totalMonthlyTokens), 10)) : null;
        const parsedDaily = totalDailyTokens !== null && totalDailyTokens !== "" ? Math.max(0, parseInt(String(totalDailyTokens), 10)) : null;
        const parsedRefillDay = tokenRefillDay ? Math.min(28, Math.max(1, parseInt(String(tokenRefillDay), 10))) : 1;

        console.log("[token-allocation POST] Saving processed values:", { mode, parsedMonthly, parsedDaily, parsedRefillDay });

        // Upsert plan limits
        const planLimits = await prisma.planLimits.upsert({
            where: { planId: id },
            update: {
                tokenAllocationMode: mode,
                totalMonthlyTokens: parsedMonthly,
                totalDailyTokens: parsedDaily,
                tokenRefillDay: parsedRefillDay,
                updatedAt: new Date(),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any,
            create: {
                id: generateId(),
                planId: id,
                tokenAllocationMode: mode,
                totalMonthlyTokens: parsedMonthly,
                totalDailyTokens: parsedDaily,
                tokenRefillDay: parsedRefillDay,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any,
        });

        console.log("[token-allocation POST] Saved successfully:", planLimits);

        // Get admin user for the audit log
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            throw new Error("Admin user not found in database");
        }

        // Audit log
        await prisma.adminAuditLog.create({
            data: {
                id: generateId(),
                adminId: admin.id,
                action: "UPDATE_PLAN_TOKEN_ALLOCATION",
                targetType: "plan",
                targetId: id,
                summary: `Updated token allocation for plan ${id} to ${mode}`,
                metadata: {
                    mode,
                    totalMonthlyTokens,
                    totalDailyTokens,
                    tokenRefillDay,
                },
            },
        });

        return NextResponse.json({ success: true, planLimits });
    } catch (error) {
        console.error("Error updating token allocation:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
