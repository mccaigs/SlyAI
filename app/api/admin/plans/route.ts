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

interface PlanPriceCreate {
    currency: string;
    amount: number;
    stripePriceId: string | null;
}

interface CreatePlanRequest {
    slug: string;
    name: string;
    description: string;
    isActive: boolean;
    isPublic: boolean;
    isHighlighted: boolean;
    isFairUse: boolean;
    displayOrder: number;
    prices: PlanPriceCreate[];
}

// POST /api/admin/plans - Create a new plan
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

        const body: CreatePlanRequest = await req.json();

        // Validate required fields
        if (!body.slug || !body.name) {
            return NextResponse.json({ error: "Slug and name are required" }, { status: 400 });
        }

        if (!body.prices || body.prices.length === 0) {
            return NextResponse.json({ error: "At least one price is required" }, { status: 400 });
        }

        // Check if slug already exists
        const existingPlan = await prisma.plan.findUnique({
            where: { slug: body.slug },
        });

        if (existingPlan) {
            return NextResponse.json({ error: "Plan with this slug already exists" }, { status: 409 });
        }

        // Create plan
        const plan = await prisma.plan.create({
            data: {
                id: generateId(),
                slug: body.slug,
                name: body.name,
                description: body.description,
                brand: "Studently",
                isActive: body.isActive,
                isPublic: body.isPublic,
                isHighlighted: body.isHighlighted,
                isFairUse: body.isFairUse,
                displayOrder: body.displayOrder,
            },
        });

        // Create prices
        for (const priceData of body.prices) {
            await prisma.planPrice.create({
                data: {
                    id: generateId(),
                    planId: plan.id,
                    currency: priceData.currency,
                    amount: priceData.amount,
                    stripePriceId: priceData.stripePriceId,
                },
            });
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
                    action: "plan.create",
                    targetType: "Plan",
                    targetId: plan.id,
                    summary: `Created plan "${plan.name}"`,
                    metadata: JSON.parse(JSON.stringify({ plan: body })),
                },
            });
        }

        return NextResponse.json({ success: true, plan });
    } catch (error) {
        console.error("Plan creation error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
