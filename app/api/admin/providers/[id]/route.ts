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

interface RouteContext {
    params: Promise<{ id: string }>;
}

// GET /api/admin/providers/[id] - Get a single provider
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

        const provider = await prisma.apiProvider.findUnique({
            where: { id },
        });

        if (!provider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        return NextResponse.json({ provider });
    } catch (error) {
        console.error("Get provider error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// PATCH /api/admin/providers/[id] - Update a provider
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

        const existingProvider = await prisma.apiProvider.findUnique({
            where: { id },
        });

        if (!existingProvider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        const updatedProvider = await prisma.apiProvider.update({
            where: { id },
            data: {
                name: body.name ?? existingProvider.name,
                baseUrl: body.baseUrl !== undefined ? body.baseUrl : existingProvider.baseUrl,
                isEnabled: body.isEnabled ?? existingProvider.isEnabled,
                monthlyBudgetCents: body.monthlyBudgetCents !== undefined ? body.monthlyBudgetCents : existingProvider.monthlyBudgetCents,
                isKilled: body.isKilled ?? existingProvider.isKilled,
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
                    action: "provider.update",
                    targetType: "ApiProvider",
                    targetId: id,
                    summary: `Updated API provider "${existingProvider.name}"`,
                    metadata: JSON.parse(JSON.stringify({
                        previousState: {
                            name: existingProvider.name,
                            baseUrl: existingProvider.baseUrl,
                            isEnabled: existingProvider.isEnabled,
                            monthlyBudgetCents: existingProvider.monthlyBudgetCents,
                            isKilled: existingProvider.isKilled,
                        },
                        newState: {
                            name: updatedProvider.name,
                            baseUrl: updatedProvider.baseUrl,
                            isEnabled: updatedProvider.isEnabled,
                            monthlyBudgetCents: updatedProvider.monthlyBudgetCents,
                            isKilled: updatedProvider.isKilled,
                        },
                    })),
                },
            });
        }

        return NextResponse.json({ success: true, provider: updatedProvider });
    } catch (error) {
        console.error("Provider update error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// DELETE /api/admin/providers/[id] - Delete a provider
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

        const { id } = await context.params;

        const existingProvider = await prisma.apiProvider.findUnique({
            where: { id },
        });

        if (!existingProvider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        await prisma.apiProvider.delete({
            where: { id },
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
                    action: "provider.delete",
                    targetType: "ApiProvider",
                    targetId: id,
                    summary: `Deleted API provider "${existingProvider.name}" (${existingProvider.slug})`,
                },
            });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Provider delete error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// POST /api/admin/providers/[id] - Special actions (reset spend, rotate key)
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

        const existingProvider = await prisma.apiProvider.findUnique({
            where: { id },
        });

        if (!existingProvider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        // Handle different actions
        if (body.action === "resetSpend") {
            await prisma.apiProvider.update({
                where: { id },
                data: {
                    currentSpendCents: 0,
                    lastBudgetReset: new Date(),
                },
            });

            if (admin) {
                await prisma.adminAuditLog.create({
                    data: {
                        adminId: admin.id,
                        action: "provider.resetSpend",
                        targetType: "ApiProvider",
                        targetId: id,
                        summary: `Reset spend counter for "${existingProvider.name}" (was $${(existingProvider.currentSpendCents / 100).toFixed(2)})`,
                    },
                });
            }

            return NextResponse.json({ success: true, message: "Spend counter reset" });
        }

        if (body.action === "toggleKill") {
            const updatedProvider = await prisma.apiProvider.update({
                where: { id },
                data: {
                    isKilled: !existingProvider.isKilled,
                },
            });

            if (admin) {
                await prisma.adminAuditLog.create({
                    data: {
                        adminId: admin.id,
                        action: existingProvider.isKilled ? "provider.unkill" : "provider.kill",
                        targetType: "ApiProvider",
                        targetId: id,
                        summary: existingProvider.isKilled
                            ? `Re-enabled kill switch for "${existingProvider.name}"`
                            : `Emergency kill switch activated for "${existingProvider.name}"`,
                    },
                });
            }

            return NextResponse.json({ success: true, isKilled: updatedProvider.isKilled });
        }

        if (body.action === "toggle") {
            const updatedProvider = await prisma.apiProvider.update({
                where: { id },
                data: {
                    isEnabled: !existingProvider.isEnabled,
                },
            });

            if (admin) {
                await prisma.adminAuditLog.create({
                    data: {
                        adminId: admin.id,
                        action: existingProvider.isEnabled ? "provider.disable" : "provider.enable",
                        targetType: "ApiProvider",
                        targetId: id,
                        summary: existingProvider.isEnabled
                            ? `Disabled API provider "${existingProvider.name}"`
                            : `Enabled API provider "${existingProvider.name}"`,
                    },
                });
            }

            return NextResponse.json({ success: true, isEnabled: updatedProvider.isEnabled });
        }

        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    } catch (error) {
        console.error("Provider action error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
