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
 * GET /api/admin/plans/[id]/models
 * 
 * Fetch all model mappings for a plan with their AI model details.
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

        const { id: planId } = await context.params;

        // Verify plan exists (cast needed until Prisma client regenerated after migration)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const plan = await (prisma.plan.findUnique as any)({
            where: { id: planId },
            select: { id: true, name: true, slug: true, defaultAutoModelId: true },
        }) as { id: string; name: string; slug: string; defaultAutoModelId: string | null } | null;

        if (!plan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Fetch all model mappings
        const planModels = await prisma.planModel.findMany({
            where: { planId },
            include: {
                aiModel: {
                    include: {
                        provider: {
                            select: {
                                id: true,
                                name: true,
                                slug: true,
                            },
                        },
                    },
                },
            },
            orderBy: { priority: "asc" },
        });

        // Serialize Decimal fields
        const serialized = planModels.map(pm => ({
            id: pm.id,
            planId: pm.planId,
            aiModelId: pm.aiModelId,
            priority: pm.priority,
            maxTokens: pm.maxTokens,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            monthlyTokenLimit: (pm as any).monthlyTokenLimit,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            dailyTokenLimit: (pm as any).dailyTokenLimit,
            monthlyCapUsd: pm.monthlyCapUsd ? Number(pm.monthlyCapUsd) : null,
            currentMonthUsd: Number(pm.currentMonthUsd),
            lastCapReset: pm.lastCapReset,
            createdAt: pm.createdAt,
            updatedAt: pm.updatedAt,
            aiModel: {
                id: pm.aiModel.id,
                modelId: pm.aiModel.modelId,
                name: pm.aiModel.name,
                enabled: pm.aiModel.enabled,
                contextLength: pm.aiModel.contextLength,
                inputPricePerM: Number(pm.aiModel.inputPricePerM),
                outputPricePerM: Number(pm.aiModel.outputPricePerM),
                supportsTools: pm.aiModel.supportsTools,
                supportsReasoning: pm.aiModel.supportsReasoning,
                supportsJson: pm.aiModel.supportsJson,
                supportsVision: pm.aiModel.supportsVision,
                provider: pm.aiModel.provider,
            },
        }));

        return NextResponse.json({
            plan,
            planModels: serialized,
        });
    } catch (error) {
        console.error("Get plan models error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * POST /api/admin/plans/[id]/models
 * 
 * Add a new model mapping to a plan.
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

        const { id: planId } = await context.params;
        const body = await req.json();

        // Validate required fields
        if (!body.aiModelId) {
            return NextResponse.json({ error: "AI Model ID is required" }, { status: 400 });
        }

        // Verify plan exists
        const plan = await prisma.plan.findUnique({
            where: { id: planId },
            select: { id: true, name: true },
        });

        if (!plan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Verify model exists and is enabled
        const aiModel = await prisma.aiModel.findUnique({
            where: { id: body.aiModelId },
            select: { id: true, name: true, enabled: true },
        });

        if (!aiModel) {
            return NextResponse.json({ error: "AI Model not found" }, { status: 404 });
        }

        if (!aiModel.enabled) {
            return NextResponse.json({
                error: "Cannot assign a disabled model. Enable it first."
            }, { status: 400 });
        }

        // Check for existing mapping
        const existing = await prisma.planModel.findUnique({
            where: {
                planId_aiModelId: {
                    planId,
                    aiModelId: body.aiModelId,
                },
            },
        });

        if (existing) {
            return NextResponse.json({
                error: "This model is already assigned to this plan"
            }, { status: 409 });
        }

        // Determine default priority (next available)
        const maxPriority = await prisma.planModel.findFirst({
            where: { planId },
            orderBy: { priority: "desc" },
            select: { priority: true },
        });

        const priority = body.priority ?? (maxPriority?.priority ?? 0) + 1;

        // Create the mapping
        const planModel = await prisma.planModel.create({
            data: {
                id: generateId(),
                planId,
                aiModelId: body.aiModelId,
                priority,
                maxTokens: body.maxTokens ?? null,
                monthlyTokenLimit: body.monthlyTokenLimit ?? null,
                dailyTokenLimit: body.dailyTokenLimit ?? null,
                monthlyCapUsd: body.monthlyCapUsd ?? null,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any,
            include: {
                aiModel: {
                    select: {
                        id: true,
                        name: true,
                        modelId: true,
                    },
                },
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
                    action: "planModel.create",
                    targetType: "PlanModel",
                    targetId: planModel.id,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    summary: `Added model "${(planModel as any).aiModel.name}" to plan "${plan.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        planId,
                        planName: plan.name,
                        aiModelId: planModel.aiModelId,
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        modelName: (planModel as any).aiModel.name,
                        priority: planModel.priority,
                        maxTokens: planModel.maxTokens,
                        monthlyCapUsd: planModel.monthlyCapUsd,
                    })),
                },
            });
        }

        return NextResponse.json({
            success: true,
            planModel: {
                ...planModel,
                monthlyCapUsd: planModel.monthlyCapUsd ? Number(planModel.monthlyCapUsd) : null,
                currentMonthUsd: Number(planModel.currentMonthUsd),
            },
        }, { status: 201 });

    } catch (error) {
        console.error("Add plan model error:", error);
        const message = process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Internal Server Error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

/**
 * DELETE /api/admin/plans/[id]/models
 * 
 * Remove a model mapping from a plan.
 * Expects { planModelId } in the request body.
 */
export async function DELETE(req: Request, context: RouteContext) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id: planId } = await context.params;
        const body = await req.json();

        if (!body.planModelId) {
            return NextResponse.json({ error: "planModelId is required" }, { status: 400 });
        }

        // Verify mapping exists and belongs to this plan
        const planModel = await prisma.planModel.findUnique({
            where: { id: body.planModelId },
            include: {
                plan: { select: { name: true } },
                aiModel: { select: { name: true } },
            },
        });

        if (!planModel) {
            return NextResponse.json({ error: "Plan-Model mapping not found" }, { status: 404 });
        }

        if (planModel.planId !== planId) {
            return NextResponse.json({ error: "Mapping does not belong to this plan" }, { status: 400 });
        }

        // Check if this model is the default auto model - if so, clear it
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const currentPlan = await (prisma.plan.findUnique as any)({
            where: { id: planId },
            select: { defaultAutoModelId: true },
        }) as { defaultAutoModelId: string | null } | null;
        
        if (currentPlan?.defaultAutoModelId === planModel.aiModelId) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (prisma.plan.update as any)({
                where: { id: planId },
                data: { defaultAutoModelId: null },
            });
        }

        // Delete the mapping
        await prisma.planModel.delete({
            where: { id: body.planModelId },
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
                    action: "planModel.delete",
                    targetType: "PlanModel",
                    targetId: body.planModelId,
                    summary: `Removed model "${planModel.aiModel.name}" from plan "${planModel.plan.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        planId,
                        planName: planModel.plan.name,
                        aiModelId: planModel.aiModelId,
                        modelName: planModel.aiModel.name,
                    })),
                },
            });
        }

        return NextResponse.json({ success: true });

    } catch (error) {
        console.error("Delete plan model error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * PATCH /api/admin/plans/[id]/models
 * 
 * Update a model mapping (priority, limits).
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

        const { id: planId } = await context.params;
        const body = await req.json();

        if (!body.planModelId) {
            return NextResponse.json({ error: "planModelId is required" }, { status: 400 });
        }

        // Verify mapping exists and belongs to this plan
        const existing = await prisma.planModel.findUnique({
            where: { id: body.planModelId },
            include: {
                plan: { select: { name: true } },
                aiModel: { select: { name: true } },
            },
        });

        if (!existing) {
            return NextResponse.json({ error: "Plan-Model mapping not found" }, { status: 404 });
        }

        if (existing.planId !== planId) {
            return NextResponse.json({ error: "Mapping does not belong to this plan" }, { status: 400 });
        }

        // Build update data
        const updateData: {
            priority?: number;
            maxTokens?: number | null;
            monthlyTokenLimit?: number | null;
            dailyTokenLimit?: number | null;
            monthlyCapUsd?: number | null;
        } = {};

        if (typeof body.priority === "number") {
            updateData.priority = body.priority;
        }
        if (body.maxTokens !== undefined) {
            updateData.maxTokens = body.maxTokens;
        }
        if (body.monthlyTokenLimit !== undefined) {
            updateData.monthlyTokenLimit = body.monthlyTokenLimit;
        }
        if (body.dailyTokenLimit !== undefined) {
            updateData.dailyTokenLimit = body.dailyTokenLimit;
        }
        if (body.monthlyCapUsd !== undefined) {
            updateData.monthlyCapUsd = body.monthlyCapUsd;
        }

        const updated = await prisma.planModel.update({
            where: { id: body.planModelId },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data: updateData as any,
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
                    action: "planModel.update",
                    targetType: "PlanModel",
                    targetId: body.planModelId,
                    summary: `Updated model "${existing.aiModel.name}" settings in plan "${existing.plan.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        planId,
                        planName: existing.plan.name,
                        modelName: existing.aiModel.name,
                        changes: updateData,
                    })),
                },
            });
        }

        return NextResponse.json({
            success: true,
            planModel: {
                ...updated,
                monthlyCapUsd: updated.monthlyCapUsd ? Number(updated.monthlyCapUsd) : null,
                currentMonthUsd: Number(updated.currentMonthUsd),
            },
        });

    } catch (error) {
        console.error("Update plan model error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

/**
 * PUT /api/admin/plans/[id]/models
 * 
 * Set the default auto model for a plan.
 * Expects { defaultAutoModelId } in the request body.
 */
export async function PUT(req: Request, context: RouteContext) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id: planId } = await context.params;
        const body = await req.json();

        // Validate: defaultAutoModelId must be provided (can be null to clear)
        if (!("defaultAutoModelId" in body)) {
            return NextResponse.json({ error: "defaultAutoModelId is required" }, { status: 400 });
        }

        const { defaultAutoModelId } = body;

        // If setting a model, verify it's assigned to this plan
        if (defaultAutoModelId !== null) {
            const planModel = await prisma.planModel.findFirst({
                where: {
                    planId,
                    aiModelId: defaultAutoModelId,
                },
            });

            if (!planModel) {
                return NextResponse.json({
                    error: "Default auto model must be one of the plan's allowed models"
                }, { status: 400 });
            }
        }

        // Update the plan
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (prisma.plan.update as any)({
            where: { id: planId },
            data: { defaultAutoModelId },
        });

        // Log the action
        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        const plan = await prisma.plan.findUnique({
            where: { id: planId },
            select: { name: true },
        });

        if (admin && plan) {
            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(),
                    adminId: admin.id,
                    action: "plan.updateDefaultModel",
                    targetType: "Plan",
                    targetId: planId,
                    summary: defaultAutoModelId 
                        ? `Set default auto model for plan "${plan.name}"` 
                        : `Cleared default auto model for plan "${plan.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        planId,
                        planName: plan.name,
                        defaultAutoModelId,
                    })),
                },
            });
        }

        return NextResponse.json({ success: true, defaultAutoModelId });

    } catch (error) {
        console.error("Set default auto model error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
