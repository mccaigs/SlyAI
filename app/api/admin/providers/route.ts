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

// GET /api/admin/providers - List all providers
export async function GET() {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const providers = await prisma.apiProvider.findMany({
            orderBy: { name: "asc" },
        });

        return NextResponse.json({ providers });
    } catch (error) {
        console.error("Get providers error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// POST /api/admin/providers - Create a new provider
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

        const body = await req.json();

        // Validate required fields
        if (!body.slug || typeof body.slug !== "string") {
            return NextResponse.json({ error: "Slug is required" }, { status: 400 });
        }

        if (!body.name || typeof body.name !== "string") {
            return NextResponse.json({ error: "Name is required" }, { status: 400 });
        }

        // Check for duplicate slug
        const existingProvider = await prisma.apiProvider.findUnique({
            where: { slug: body.slug },
        });

        if (existingProvider) {
            return NextResponse.json({ error: "A provider with this slug already exists" }, { status: 409 });
        }

        // Create the provider
        const provider = await prisma.apiProvider.create({
            data: {
                slug: body.slug.trim().toLowerCase(),
                name: body.name.trim(),
                baseUrl: body.baseUrl?.trim() || null,
                isEnabled: body.isEnabled ?? true,
                monthlyBudgetCents: body.monthlyBudgetCents ?? null,
                currentSpendCents: 0,
                isKilled: body.isKilled ?? false,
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
                    action: "provider.create",
                    targetType: "ApiProvider",
                    targetId: provider.id,
                    summary: `Created API provider "${provider.name}" (${provider.slug})`,
                    metadata: JSON.parse(JSON.stringify({
                        slug: provider.slug,
                        name: provider.name,
                        baseUrl: provider.baseUrl,
                        isEnabled: provider.isEnabled,
                        monthlyBudgetCents: provider.monthlyBudgetCents,
                    })),
                },
            });
        }

        return NextResponse.json({ success: true, provider }, { status: 201 });
    } catch (error) {
        console.error("Create provider error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
