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

// GET /api/admin/plans/[id]/features
// Fetch all features for a plan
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

        const { id } = await params;

        const features = await prisma.planFeature.findMany({
            where: { planId: id },
            orderBy: { featureSlug: "asc" },
        });

        return NextResponse.json({ features });
    } catch (error) {
        console.error("Error fetching plan features:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

// POST /api/admin/plans/[id]/features
// Toggle a feature on/off for a plan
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
        const { featureSlug, enabled } = body;

        if (!featureSlug || typeof enabled !== "boolean") {
            return NextResponse.json(
                { error: "featureSlug and enabled are required" },
                { status: 400 }
            );
        }

        // Upsert the plan feature
        const planFeature = await prisma.planFeature.upsert({
            where: {
                planId_featureSlug: {
                    planId: id,
                    featureSlug,
                },
            },
            update: {
                enabled,
                updatedAt: new Date(),
            },
            create: {
                id: generateId(),
                planId: id,
                featureSlug,
                enabled,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any, // Cast to any because types might be out of sync
        });

        // Get admin user for the audit log
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            throw new Error("Admin user not found in database");
        }

        // Log admin action
        await prisma.adminAuditLog.create({
            data: {
                id: generateId(),
                adminId: admin.id,
                action: enabled ? "ENABLE_PLAN_FEATURE" : "DISABLE_PLAN_FEATURE",
                targetType: "plan_feature",
                targetId: `${id}:${featureSlug}`,
                summary: `${enabled ? "Enabled" : "Disabled"} feature ${featureSlug} for plan ${id}`,
                metadata: { planId: id, featureSlug, enabled },
            },
        });

        return NextResponse.json({ success: true, planFeature });
    } catch (error) {
        console.error("Error updating plan feature:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
