import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

interface RouteContext {
    params: Promise<{ id: string }>;
}

// GET /api/admin/providers/[id]/models - Fetch enabled models for a provider
export async function GET(req: Request, context: RouteContext) {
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

        // Verify provider exists
        const provider = await prisma.apiProvider.findUnique({
            where: { id },
            select: {
                id: true,
                slug: true,
                defaultModelId: true,
            },
        });

        if (!provider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        // Fetch enabled models for this provider
        const models = await prisma.aiModel.findMany({
            where: {
                providerId: id,
                enabled: true,
            },
            orderBy: {
                displayOrder: "asc",
            },
            select: {
                id: true,
                modelId: true,
                name: true,
                contextLength: true,
                supportsChat: true,
                supportsTools: true,
                supportsReasoning: true,
                supportsJson: true,
                supportsVision: true,
                supportsCode: true,
                inputPricePerM: true,
                outputPricePerM: true,
            },
        });

        return NextResponse.json({
            providerId: provider.id,
            providerSlug: provider.slug,
            defaultModelId: provider.defaultModelId,
            models,
        });
    } catch (error) {
        console.error("Models fetch error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
