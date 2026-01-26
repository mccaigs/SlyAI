import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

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
 * GET /api/admin/models
 * 
 * Fetch all AI models with optional filtering.
 * Query params:
 * - providerId: Filter by provider
 * - enabled: Filter by enabled status (true/false)
 * - search: Search by name or modelId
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

        const { searchParams } = new URL(req.url);
        const providerId = searchParams.get("providerId");
        const enabledParam = searchParams.get("enabled");
        const search = searchParams.get("search");

        // Build where clause
        const where: {
            providerId?: string;
            enabled?: boolean;
            OR?: { name?: { contains: string; mode: "insensitive" }; modelId?: { contains: string; mode: "insensitive" } }[];
        } = {};

        if (providerId) {
            where.providerId = providerId;
        }

        if (enabledParam !== null) {
            where.enabled = enabledParam === "true";
        }

        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { modelId: { contains: search, mode: "insensitive" } },
            ];
        }

        const models = await prisma.aiModel.findMany({
            where,
            select: {
                id: true,
                modelId: true,
                canonicalSlug: true,
                name: true,
                description: true,
                contextLength: true,
                inputPricePerM: true,
                outputPricePerM: true,
                supportsTools: true,
                supportsReasoning: true,
                supportsJson: true,
                supportsVision: true,
                enabled: true,
                displayOrder: true,
                createdAt: true,
                updatedAt: true,
                provider: {
                    select: {
                        id: true,
                        slug: true,
                        name: true,
                    },
                },
            },
            orderBy: [
                { enabled: "desc" },
                { displayOrder: "asc" },
                { name: "asc" },
            ],
        });

        // Convert Decimal fields to numbers for JSON serialization
        const serializedModels = models.map(m => ({
            ...m,
            inputPricePerM: Number(m.inputPricePerM),
            outputPricePerM: Number(m.outputPricePerM),
        }));

        return NextResponse.json({ models: serializedModels });
    } catch (error) {
        console.error("Get models error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
