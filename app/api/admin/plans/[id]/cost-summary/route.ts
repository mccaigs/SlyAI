import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/convex-auth-server";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

// GET /api/admin/plans/[id]/cost-summary
// Calculate estimated costs and margins for a plan
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id } = await params;

        // Fetch plan with prices and models
        const plan = await prisma.plan.findUnique({
            where: { id },
            include: {
                planPrices: true,
                planModels: {
                    where: { enabled: true },
                    include: {
                        aiModel: {
                            include: {
                                provider: true,
                            },
                        },
                    },
                },
                planLimits: true,
            },
        });

        if (!plan) {
            return NextResponse.json({ error: "Plan not found" }, { status: 404 });
        }

        // Extract prices
        const gbpPrice =
            plan.planPrices.find((p) => p.currency === "GBP")?.amount || null;
        const usdPrice =
            plan.planPrices.find((p) => p.currency === "USD")?.amount || null;
        const eurPrice =
            plan.planPrices.find((p) => p.currency === "EUR")?.amount || null;

        // Calculate estimated monthly cost
        const costBreakdown = calculateEstimatedCost(plan);

        // Convert prices from cents to USD (assuming 1.27 USD = 1 GBP, 1.1 USD = 1 EUR roughly)
        const gbpInUsd = gbpPrice ? (gbpPrice / 100) * 1.27 : null;
        const usdInUsd = usdPrice ? usdPrice / 100 : null;
        const eurInUsd = eurPrice ? (eurPrice / 100) * 1.1 : null;

        // Calculate margins
        const marginPercentGbp =
            gbpInUsd && costBreakdown.estimatedMonthlyCostUsd > 0
                ? ((gbpInUsd - costBreakdown.estimatedMonthlyCostUsd) / gbpInUsd) * 100
                : null;

        const marginPercentUsd =
            usdInUsd && costBreakdown.estimatedMonthlyCostUsd > 0
                ? ((usdInUsd - costBreakdown.estimatedMonthlyCostUsd) / usdInUsd) * 100
                : null;

        const marginPercentEur =
            eurInUsd && costBreakdown.estimatedMonthlyCostUsd > 0
                ? ((eurInUsd - costBreakdown.estimatedMonthlyCostUsd) / eurInUsd) * 100
                : null;

        return NextResponse.json({
            estimatedMonthlyCostUsd: costBreakdown.estimatedMonthlyCostUsd,
            planPriceGbp: gbpPrice,
            planPriceUsd: usdPrice,
            planPriceEur: eurPrice,
            marginPercentGbp,
            marginPercentUsd,
            marginPercentEur,
            breakdown: costBreakdown.breakdown,
        });
    } catch (error) {
        console.error("Error calculating cost summary:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

/**
 * Calculate estimated monthly cost based on token allocation and model pricing
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function calculateEstimatedCost(plan: any) {
    const breakdown: {
        modelId: string;
        modelName: string;
        estimatedTokensPerMonth: number;
        estimatedCostUsd: number;
    }[] = [];

    let totalCost = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pl = plan.planLimits as any;

    const allocationMode = pl?.tokenAllocationMode || "total_pool";
    const totalMonthlyTokens = pl?.totalMonthlyTokens || 0;

    console.log("[cost-summary] planLimits Raw:", pl);
    console.log("[cost-summary] mode:", allocationMode, "tokens:", totalMonthlyTokens);
    console.log("[cost-summary] models count:", plan.planModels?.length);

    if (allocationMode === "total_pool" && totalMonthlyTokens > 0) {
        // Total pool mode: distribute tokens across models
        // Assume even distribution for simplicity (could be weighted by priority)
        const modelsCount = plan.planModels.length || 1;
        const tokensPerModel = Math.floor(totalMonthlyTokens / modelsCount);

        for (const pm of plan.planModels) {
            // Assume 50/50 split input/output tokens
            const inputTokens = tokensPerModel * 0.5;
            const outputTokens = tokensPerModel * 0.5;

            // Calculate cost (prices are per 1M tokens)
            const inputCost =
                (inputTokens / 1_000_000) * parseFloat(pm.aiModel.inputPricePerM);
            const outputCost =
                (outputTokens / 1_000_000) * parseFloat(pm.aiModel.outputPricePerM);
            const modelCost = inputCost + outputCost;

            breakdown.push({
                modelId: pm.aiModel.id,
                modelName: pm.aiModel.name,
                estimatedTokensPerMonth: tokensPerModel,
                estimatedCostUsd: modelCost,
            });

            totalCost += modelCost;
        }
    } else if (allocationMode === "per_model") {
        // Per-model mode: use individual limits
        for (const pm of plan.planModels) {
            const monthlyLimit = pm.monthlyTokenLimit || 0;

            if (monthlyLimit > 0) {
                const inputTokens = monthlyLimit * 0.5;
                const outputTokens = monthlyLimit * 0.5;

                const inputCost =
                    (inputTokens / 1_000_000) * parseFloat(pm.aiModel.inputPricePerM);
                const outputCost =
                    (outputTokens / 1_000_000) * parseFloat(pm.aiModel.outputPricePerM);
                const modelCost = inputCost + outputCost;

                breakdown.push({
                    modelId: pm.aiModel.id,
                    modelName: pm.aiModel.name,
                    estimatedTokensPerMonth: monthlyLimit,
                    estimatedCostUsd: modelCost,
                });

                totalCost += modelCost;
            }
        }
    } else {
        // No limits configured - return a baseline estimate
        // Assume 100k tokens per month per model as a baseline
        const baselineTokens = 100_000;

        for (const pm of plan.planModels) {
            const inputTokens = baselineTokens * 0.5;
            const outputTokens = baselineTokens * 0.5;

            const inputCost =
                (inputTokens / 1_000_000) * parseFloat(pm.aiModel.inputPricePerM);
            const outputCost =
                (outputTokens / 1_000_000) * parseFloat(pm.aiModel.outputPricePerM);
            const modelCost = inputCost + outputCost;

            breakdown.push({
                modelId: pm.aiModel.id,
                modelName: pm.aiModel.name,
                estimatedTokensPerMonth: baselineTokens,
                estimatedCostUsd: modelCost,
            });

            totalCost += modelCost;
        }
    }

    return {
        estimatedMonthlyCostUsd: totalCost,
        breakdown,
    };
}
