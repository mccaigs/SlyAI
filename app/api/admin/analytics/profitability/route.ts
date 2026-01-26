import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import {
    getAllPlanForecasts,
    getPlatformCostSummary,
    getModelCostBreakdown,
    getTopCostUsers,
    getCostTrend,
    runAlertChecks,
} from "@/lib/analytics";

/**
 * Check if the current user has admin privileges.
 */
async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

/**
 * GET /api/admin/analytics/profitability
 * 
 * Returns complete profitability dashboard data.
 */
export async function GET(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const url = new URL(req.url);
        const days = parseInt(url.searchParams.get("days") || "30");

        // Fetch all analytics data in parallel
        const [
            platformSummary,
            planForecasts,
            modelBreakdown,
            topUsers,
            costTrend,
            alerts,
        ] = await Promise.all([
            getPlatformCostSummary(days),
            getAllPlanForecasts(),
            getModelCostBreakdown(undefined, days),
            getTopCostUsers(20, days),
            getCostTrend(days),
            runAlertChecks(),
        ]);

        return NextResponse.json({
            platform: platformSummary,
            plans: planForecasts,
            models: modelBreakdown,
            topUsers,
            costTrend,
            alerts: {
                items: alerts.alerts,
                summary: alerts.summary,
                checkedAt: alerts.checkedAt,
            },
            meta: {
                periodDays: days,
                generatedAt: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error("Analytics error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
