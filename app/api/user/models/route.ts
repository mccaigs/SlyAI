import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/user/models
 * 
 * Returns the user's allowed models based on their plan, plus the default auto model.
 * This is used by the chat UI to populate the model selector dropdown.
 * 
 * Response shape:
 * {
 *   allowedModels: Array<{ id: string, name: string, description?: string }>
 *   defaultAutoModelId: string | null
 * }
 * 
 * SECURITY: Only returns display names and IDs. Never exposes pricing or internal details.
 */
export async function GET() {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const userId = session.user.id;

        // Get user's subscription and plan
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                Subscription: true,
            },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const planSlug = user.Subscription?.plan || "free";

        // Get plan with its allowed models (cast needed until Prisma client regenerated)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const plan = await (prisma.plan.findUnique as any)({
            where: { slug: planSlug },
            select: {
                id: true,
                defaultAutoModelId: true,
                planModels: {
                    where: {
                        aiModel: {
                            enabled: true,
                            provider: {
                                isEnabled: true,
                                isKilled: false,
                            },
                        },
                    },
                    include: {
                        aiModel: {
                            select: {
                                id: true,
                                name: true,
                                description: true,
                                supportsReasoning: true,
                                supportsVision: true,
                                supportsTools: true,
                            },
                        },
                    },
                    orderBy: {
                        priority: "asc",
                    },
                },
            },
        }) as {
            id: string;
            defaultAutoModelId: string | null;
            planModels: Array<{
                aiModel: {
                    id: string;
                    name: string;
                    description: string | null;
                    supportsReasoning: boolean;
                    supportsVision: boolean;
                    supportsTools: boolean;
                };
            }>;
        } | null;

        if (!plan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Transform to safe response shape (no internal details exposed)
        const allowedModels = plan.planModels.map(pm => ({
            id: pm.aiModel.id,
            name: pm.aiModel.name,
            description: pm.aiModel.description,
            capabilities: {
                reasoning: pm.aiModel.supportsReasoning,
                vision: pm.aiModel.supportsVision,
                tools: pm.aiModel.supportsTools,
            },
        }));

        return NextResponse.json({
            allowedModels,
            defaultAutoModelId: plan.defaultAutoModelId,
        });

    } catch (error) {
        console.error("Get user models error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
