import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { runAlertChecks, persistAlerts } from "@/lib/analytics";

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
 * GET /api/admin/analytics/alerts
 * 
 * Returns current cost alerts.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const result = await runAlertChecks();

        return NextResponse.json({
            alerts: result.alerts,
            summary: result.summary,
            checkedAt: result.checkedAt,
        });
    } catch (error) {
        console.error("Alerts error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * POST /api/admin/analytics/alerts
 * 
 * Manually trigger alert check and persist results.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function POST(_req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const result = await runAlertChecks();

        // Persist critical and warning alerts
        const alertsToPersist = result.alerts.filter(
            a => a.severity === "critical" || a.severity === "warning"
        );

        if (alertsToPersist.length > 0) {
            await persistAlerts(alertsToPersist);
        }

        return NextResponse.json({
            success: true,
            persisted: alertsToPersist.length,
            alerts: result.alerts,
            summary: result.summary,
            checkedAt: result.checkedAt,
        });
    } catch (error) {
        console.error("Alert trigger error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
