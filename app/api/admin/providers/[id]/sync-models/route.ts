import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { syncOpenRouterModels } from "@/lib/providers/openrouter";
import { generateId } from "@/lib/id-utils";
import { decryptSecret } from "@/lib/security/encryption";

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

export async function POST(req: Request, context: RouteContext) {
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

        const provider = await prisma.apiProvider.findUnique({
            where: { id },
        });

        if (!provider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        if (provider.slug.toLowerCase() !== "openrouter") {
            return NextResponse.json({ error: "Model sync is only supported for OpenRouter" }, { status: 400 });
        }

        if (!provider.apiKey) {
            return NextResponse.json({ error: "API key is not configured" }, { status: 400 });
        }

        // Decrypt API key before using
        const decryptedApiKey = decryptSecret(provider.apiKey);
        const result = await syncOpenRouterModels(provider.id, decryptedApiKey);

        // Audit Log
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (admin) {
            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(),
                    adminId: admin.id,
                    action: "provider.syncModels",
                    targetType: "ApiProvider",
                    targetId: provider.id,
                    summary: `Synced models for "${provider.name}" (${result.created} new, ${result.updated} updated)`,
                    metadata: JSON.parse(JSON.stringify(result)),
                },
            });
        }

        return NextResponse.json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error("Sync models error:", error);
        return NextResponse.json({
            error: error instanceof Error ? error.message : "Internal Server Error"
        }, { status: 500 });
    }
}
