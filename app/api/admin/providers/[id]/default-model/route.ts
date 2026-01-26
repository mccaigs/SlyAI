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

interface RouteContext {
    params: Promise<{ id: string }>;
}

// PATCH /api/admin/providers/[id]/default-model - Set default model for a provider
export async function PATCH(req: Request, context: RouteContext) {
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
        const body = await req.json();

        const { modelId } = body;

        if (!modelId) {
            return NextResponse.json(
                { error: "modelId is required" },
                { status: 400 }
            );
        }

        // Verify provider exists
        const provider = await prisma.apiProvider.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                slug: true,
                defaultModelId: true,
            },
        });

        if (!provider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        // Verify the model exists and belongs to this provider
        const model = await prisma.aiModel.findFirst({
            where: {
                id: modelId,
                providerId: id,
                enabled: true,
            },
            select: {
                id: true,
                name: true,
                modelId: true,
            },
        });

        if (!model) {
            return NextResponse.json(
                { error: "Model not found or not enabled" },
                { status: 404 }
            );
        }

        // Update provider's default model
        const updatedProvider = await prisma.apiProvider.update({
            where: { id },
            data: {
                defaultModelId: modelId,
            },
            select: {
                id: true,
                defaultModelId: true,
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
                    id: generateId(),
                    adminId: admin.id,
                    action: "provider.setDefaultModel",
                    targetType: "ApiProvider",
                    targetId: id,
                    summary: `Set default model for "${provider.name}" to "${model.name}" (${model.modelId})`,
                },
            });
        }

        return NextResponse.json({
            success: true,
            defaultModelId: updatedProvider.defaultModelId,
        });
    } catch (error) {
        console.error("Default model update error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
