import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId, generateTimestamp } from "@/lib/id-utils";
import { encryptSecret } from "@/lib/security/encryption";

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
 * Sanitize provider data for API response.
 * SECURITY: Never expose apiKey in responses.
 */
function sanitizeProvider(provider: {
    id: string;
    slug: string;
    name: string;
    baseUrl: string | null;
    apiKey?: string | null;
    isEnabled: boolean;
    monthlyBudgetCents: number | null;
    currentSpendCents: number;
    isKilled: boolean;
    createdAt: Date;
    updatedAt: Date;
}) {
    return {
        id: provider.id,
        slug: provider.slug,
        name: provider.name,
        baseUrl: provider.baseUrl,
        isEnabled: provider.isEnabled,
        monthlyBudgetCents: provider.monthlyBudgetCents,
        currentSpendCents: provider.currentSpendCents,
        isKilled: provider.isKilled,
        createdAt: provider.createdAt,
        updatedAt: provider.updatedAt,
        hasApiKey: !!provider.apiKey,
    };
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

        // SECURITY: Select only safe fields, never include apiKey
        const providers = await prisma.apiProvider.findMany({
            orderBy: { name: "asc" },
            select: {
                id: true,
                slug: true,
                name: true,
                baseUrl: true,
                isEnabled: true,
                monthlyBudgetCents: true,
                currentSpendCents: true,
                lastBudgetReset: true,
                isKilled: true,
                createdAt: true,
                updatedAt: true,
                // SECURITY: Intentionally omit apiKey
            },
        });

        // Add hasApiKey flag (always false here since we don't select it)
        // TODO: After Prisma regeneration, add a separate query to check for key existence
        const providersWithKeyStatus = providers.map(p => ({
            ...p,
            hasApiKey: false,
        }));

        return NextResponse.json({ providers: providersWithKeyStatus });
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
            where: { slug: body.slug.trim().toLowerCase() },
        });

        if (existingProvider) {
            return NextResponse.json({ error: "A provider with this slug already exists" }, { status: 409 });
        }

        // Create the provider
        // WORKAROUND: Explicit ID and updatedAt due to stale Prisma client
        // TODO: Remove generateId() and generateTimestamp() after `npx prisma generate`
        const provider = await prisma.apiProvider.create({
            data: {
                id: generateId(),
                slug: body.slug.trim().toLowerCase(),
                name: body.name.trim(),
                baseUrl: body.baseUrl?.trim() || null,
                // Encrypt API key before storing
                apiKey: body.apiKey?.trim() ? encryptSecret(body.apiKey.trim()) : null,
                isEnabled: body.isEnabled ?? true,
                monthlyBudgetCents: body.monthlyBudgetCents ?? null,
                currentSpendCents: 0,
                isKilled: body.isKilled ?? false,
                updatedAt: generateTimestamp(),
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
                    id: generateId(), // WORKAROUND: Remove after Prisma regeneration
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

        return NextResponse.json({ success: true, provider: sanitizeProvider(provider) }, { status: 201 });
    } catch (error) {
        console.error("Create provider error:", error);
        // Return detailed error in development for debugging
        const message = process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Internal Server Error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
