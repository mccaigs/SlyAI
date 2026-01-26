import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";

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

interface RouteContext {
    params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/models/[id]
 * 
 * Fetch a single AI model by ID.
 */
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

        const model = await prisma.aiModel.findUnique({
            where: { id },
            include: {
                provider: {
                    select: {
                        id: true,
                        slug: true,
                        name: true,
                    },
                },
            },
        });

        if (!model) {
            return NextResponse.json({ error: "Model not found" }, { status: 404 });
        }

        // Convert Decimal fields for JSON serialization
        const serialized = {
            ...model,
            inputPricePerM: Number(model.inputPricePerM),
            outputPricePerM: Number(model.outputPricePerM),
        };

        return NextResponse.json({ model: serialized });
    } catch (error) {
        console.error("Get model error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * PATCH /api/admin/models/[id]
 * 
 * Update a model's admin-controlled fields (enabled, displayOrder).
 * Pricing and capabilities are read-only from provider.
 */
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

        const existing = await prisma.aiModel.findUnique({
            where: { id },
            include: {
                provider: {
                    select: { name: true },
                },
            },
        });

        if (!existing) {
            return NextResponse.json({ error: "Model not found" }, { status: 404 });
        }

        // Only allow updating admin-controlled fields
        const updateData: {
            enabled?: boolean;
            displayOrder?: number;
        } = {};

        if (typeof body.enabled === "boolean") {
            updateData.enabled = body.enabled;
        }

        if (typeof body.displayOrder === "number") {
            updateData.displayOrder = body.displayOrder;
        }

        const updated = await prisma.aiModel.update({
            where: { id },
            data: updateData,
        });

        // Log the action
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (admin) {
            const changes: string[] = [];
            if (updateData.enabled !== undefined) {
                changes.push(updateData.enabled ? "enabled" : "disabled");
            }
            if (updateData.displayOrder !== undefined) {
                changes.push(`order=${updateData.displayOrder}`);
            }

            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(),
                    adminId: admin.id,
                    action: "model.update",
                    targetType: "AiModel",
                    targetId: id,
                    summary: `Updated model "${existing.name}" (${changes.join(", ")})`,
                    metadata: JSON.parse(JSON.stringify({
                        modelId: existing.modelId,
                        provider: existing.provider.name,
                        changes: updateData,
                    })),
                },
            });
        }

        return NextResponse.json({
            success: true,
            model: {
                ...updated,
                inputPricePerM: Number(updated.inputPricePerM),
                outputPricePerM: Number(updated.outputPricePerM),
            },
        });
    } catch (error) {
        console.error("Update model error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * POST /api/admin/models/[id]
 * 
 * Handle special actions like toggle-enabled.
 */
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
        const body = await req.json();

        if (body.action !== "toggle") {
            return NextResponse.json({ error: "Unknown action" }, { status: 400 });
        }

        const existing = await prisma.aiModel.findUnique({
            where: { id },
            include: {
                provider: {
                    select: { name: true },
                },
            },
        });

        if (!existing) {
            return NextResponse.json({ error: "Model not found" }, { status: 404 });
        }

        const updated = await prisma.aiModel.update({
            where: { id },
            data: { enabled: !existing.enabled },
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
                    action: updated.enabled ? "model.enable" : "model.disable",
                    targetType: "AiModel",
                    targetId: id,
                    summary: `${updated.enabled ? "Enabled" : "Disabled"} model "${existing.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        modelId: existing.modelId,
                        provider: existing.provider.name,
                    })),
                },
            });
        }

        return NextResponse.json({
            success: true,
            enabled: updated.enabled,
        });
    } catch (error) {
        console.error("Model action error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
