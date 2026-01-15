/**
 * Cost Analytics - Data Layer
 * 
 * Read-only analytics queries for cost tracking and forecasting.
 * All calculations use real usage data from UsageLog.
 * 
 * NO ESTIMATIONS. NO DUPLICATED PRICING LOGIC.
 * Only ground-truth data from the execution layer.
 */

import { prisma } from "@/lib/prisma";

// ============================================================
// TYPES
// ============================================================

export interface PlanCostSummary {
    planId: string;
    planSlug: string;
    planName: string;
    priceGbp: number;          // Plan price in pence
    priceUsd: number;          // Converted to USD (1 GBP = 1.27 USD)
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number;
    avgCostPerRequest: number;
    avgCostPerUser: number;
    activeUsers: number;
    periodDays: number;
}

export interface PlanForecast {
    planId: string;
    planSlug: string;
    planName: string;
    priceUsd: number;
    // Historical (actual)
    last7DaysCostUsd: number;
    last14DaysCostUsd: number;
    last30DaysCostUsd: number;
    // Forecasted monthly
    forecastedMonthlyCostUsd: number;
    // Margin
    marginUsd: number;
    marginPct: number;
    // Status
    status: "healthy" | "watch" | "loss_making";
    // Breakdown
    avgDailyCostUsd: number;
    activeUsersLast30Days: number;
    avgCostPerUserUsd: number;
}

export interface ModelCostBreakdown {
    aiModelId: string;
    modelName: string;
    providerName: string;
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number;
    avgCostPerRequest: number;
    usageSharePct: number;
    costPer1kRequests: number;
}

export interface UserCostOutlier {
    userId: string;
    userEmail: string;
    userName: string | null;
    planSlug: string | null;
    planAllowanceUsd: number | null;
    totalRequests: number;
    totalCostUsd: number;
    pctOfAllowance: number | null;
    avgCostPerRequest: number;
    isAboveThreshold: boolean;
}

export interface CostTrendPoint {
    date: string;         // YYYY-MM-DD
    totalCostUsd: number;
    totalRequests: number;
    uniqueUsers: number;
}

export interface CostAlert {
    id: string;
    type: "margin_low" | "cost_spike" | "user_abuse" | "loss_projected";
    severity: "warning" | "critical";
    planId?: string;
    planSlug?: string;
    modelId?: string;
    userId?: string;
    message: string;
    data: Record<string, unknown>;
    createdAt: Date;
}

// ============================================================
// CONSTANTS
// ============================================================

// GBP to USD exchange rate (update periodically or fetch from API)
const GBP_TO_USD = 1.27;

// Margin thresholds
const MARGIN_HEALTHY_THRESHOLD = 0.30;  // 30%+ = healthy
const MARGIN_WATCH_THRESHOLD = 0.10;    // 10-30% = watch
// Below 10% = loss_making

// Alert thresholds
const USER_ABUSE_THRESHOLD_PCT = 0.50;  // User consuming >50% of plan allowance

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function gbpToUsd(pence: number): number {
    return (pence / 100) * GBP_TO_USD;
}

function getDateDaysAgo(days: number): Date {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - days);
    return date;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _getStartOfMonth(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

// ============================================================
// ANALYTICS QUERIES
// ============================================================

/**
 * Get cost summary for a specific plan over a time period.
 */
export async function getPlanCostSummary(
    planId: string,
    days: number = 30
): Promise<PlanCostSummary | null> {
    const startDate = getDateDaysAgo(days);

    // Get plan details
    const plan = await prisma.plan.findUnique({
        where: { id: planId },
        include: {
            planPrices: {
                where: { currency: 'GBP' },
            },
        },
    });

    if (!plan) return null;

    // Get GBP price in pence (amount is in cents, so convert)
    const monthlyPriceGbp = plan.planPrices[0]?.amount || 0;

    // Aggregate usage data
    const usage = await prisma.usageLog.aggregate({
        where: {
            planId,
            createdAt: { gte: startDate },
        },
        _count: { id: true },
        _sum: {
            inputTokens: true,
            outputTokens: true,
            costUsd: true,
        },
    });

    // Count unique active users
    const activeUsers = await prisma.usageLog.groupBy({
        by: ["userId"],
        where: {
            planId,
            createdAt: { gte: startDate },
        },
    });

    const totalRequests = usage._count.id || 0;
    const totalCostUsd = Number(usage._sum.costUsd || 0);
    const userCount = activeUsers.length || 1; // Avoid division by zero

    return {
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
        priceGbp: monthlyPriceGbp,
        priceUsd: gbpToUsd(monthlyPriceGbp),
        totalRequests,
        totalInputTokens: usage._sum.inputTokens || 0,
        totalOutputTokens: usage._sum.outputTokens || 0,
        totalCostUsd,
        avgCostPerRequest: totalRequests > 0 ? totalCostUsd / totalRequests : 0,
        avgCostPerUser: totalCostUsd / userCount,
        activeUsers: activeUsers.length,
        periodDays: days,
    };
}

/**
 * Get cost forecast for a plan.
 * Uses weighted average: last 7 days weighted 2x vs older data.
 */
export async function getPlanForecast(planId: string): Promise<PlanForecast | null> {
    const plan = await prisma.plan.findUnique({
        where: { id: planId },
        include: {
            planPrices: {
                where: { currency: 'GBP' },
            },
        },
    });

    if (!plan) return null;

    // Get GBP price in pence (amount is in cents, so convert)
    const monthlyPriceGbp = plan.planPrices[0]?.amount || 0;

    const date7DaysAgo = getDateDaysAgo(7);
    const date14DaysAgo = getDateDaysAgo(14);
    const date30DaysAgo = getDateDaysAgo(30);

    // Get costs for different periods
    const [last7Days, last14Days, last30Days, activeUsers] = await Promise.all([
        prisma.usageLog.aggregate({
            where: { planId, createdAt: { gte: date7DaysAgo } },
            _sum: { costUsd: true },
        }),
        prisma.usageLog.aggregate({
            where: { planId, createdAt: { gte: date14DaysAgo } },
            _sum: { costUsd: true },
        }),
        prisma.usageLog.aggregate({
            where: { planId, createdAt: { gte: date30DaysAgo } },
            _sum: { costUsd: true },
        }),
        prisma.usageLog.groupBy({
            by: ["userId"],
            where: { planId, createdAt: { gte: date30DaysAgo } },
        }),
    ]);

    const last7DaysCostUsd = Number(last7Days._sum.costUsd || 0);
    const last14DaysCostUsd = Number(last14Days._sum.costUsd || 0);
    const last30DaysCostUsd = Number(last30Days._sum.costUsd || 0);

    // Weighted forecast: recent data weighted more heavily
    // Weight: last 7 days × 2, rest of 30 days × 1
    const dailyAvgLast7 = last7DaysCostUsd / 7;
    const dailyAvgRest = (last30DaysCostUsd - last7DaysCostUsd) / 23;

    // If no data in last 7 days, use 30-day average
    let avgDailyCostUsd: number;
    if (last7DaysCostUsd === 0 && last30DaysCostUsd === 0) {
        avgDailyCostUsd = 0;
    } else if (last7DaysCostUsd === 0) {
        avgDailyCostUsd = last30DaysCostUsd / 30;
    } else {
        // Weighted: 60% recent, 40% older
        avgDailyCostUsd = (dailyAvgLast7 * 0.6) + (dailyAvgRest * 0.4);
    }

    const forecastedMonthlyCostUsd = avgDailyCostUsd * 30;
    const priceUsd = gbpToUsd(monthlyPriceGbp);
    const marginUsd = priceUsd - forecastedMonthlyCostUsd;
    const marginPct = priceUsd > 0 ? marginUsd / priceUsd : 0;

    // Determine status
    let status: "healthy" | "watch" | "loss_making";
    if (marginPct >= MARGIN_HEALTHY_THRESHOLD) {
        status = "healthy";
    } else if (marginPct >= MARGIN_WATCH_THRESHOLD) {
        status = "watch";
    } else {
        status = "loss_making";
    }

    const userCount = activeUsers.length || 1;

    return {
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
        priceUsd,
        last7DaysCostUsd,
        last14DaysCostUsd,
        last30DaysCostUsd,
        forecastedMonthlyCostUsd,
        marginUsd,
        marginPct,
        status,
        avgDailyCostUsd,
        activeUsersLast30Days: activeUsers.length,
        avgCostPerUserUsd: forecastedMonthlyCostUsd / userCount,
    };
}

/**
 * Get cost breakdown by model.
 */
export async function getModelCostBreakdown(
    planId?: string,
    days: number = 30
): Promise<ModelCostBreakdown[]> {
    const startDate = getDateDaysAgo(days);

    // Get aggregated usage by model
    const modelUsage = await prisma.usageLog.groupBy({
        by: ["aiModelId"],
        where: {
            aiModelId: { not: null },
            createdAt: { gte: startDate },
            ...(planId ? { planId } : {}),
        },
        _count: { id: true },
        _sum: {
            inputTokens: true,
            outputTokens: true,
            costUsd: true,
        },
    });

    // Get total cost for percentage calculation
    const totalCost = modelUsage.reduce(
        (sum, m) => sum + Number(m._sum.costUsd || 0),
        0
    );

    // Get model details
    const modelIds = modelUsage
        .map(m => m.aiModelId)
        .filter((id): id is string => id !== null);

    const models = await prisma.aiModel.findMany({
        where: { id: { in: modelIds } },
        include: {
            provider: { select: { name: true } },
        },
    });

    const modelMap = new Map(models.map(m => [m.id, m]));

    return modelUsage
        .filter(m => m.aiModelId)
        .map(m => {
            const model = modelMap.get(m.aiModelId!);
            const costUsd = Number(m._sum.costUsd || 0);
            const requests = m._count.id || 0;

            return {
                aiModelId: m.aiModelId!,
                modelName: model?.name || "Unknown",
                providerName: model?.provider?.name || "Unknown",
                totalRequests: requests,
                totalInputTokens: m._sum.inputTokens || 0,
                totalOutputTokens: m._sum.outputTokens || 0,
                totalCostUsd: costUsd,
                avgCostPerRequest: requests > 0 ? costUsd / requests : 0,
                usageSharePct: totalCost > 0 ? (costUsd / totalCost) * 100 : 0,
                costPer1kRequests: requests > 0 ? (costUsd / requests) * 1000 : 0,
            };
        })
        .sort((a, b) => b.totalCostUsd - a.totalCostUsd);
}

/**
 * Get top cost users (outliers).
 */
export async function getTopCostUsers(
    limit: number = 20,
    days: number = 30
): Promise<UserCostOutlier[]> {
    const startDate = getDateDaysAgo(days);

    // Get aggregated usage by user with plan
    const userUsage = await prisma.usageLog.groupBy({
        by: ["userId", "planId"],
        where: {
            createdAt: { gte: startDate },
        },
        _count: { id: true },
        _sum: { costUsd: true },
        orderBy: {
            _sum: { costUsd: "desc" },
        },
        take: limit * 2, // Get extra to handle grouping
    });

    // Aggregate by user (they might have multiple plans)
    const userTotals = new Map<string, {
        totalCostUsd: number;
        totalRequests: number;
        planId: string | null;
    }>();

    for (const u of userUsage) {
        const existing = userTotals.get(u.userId);
        if (existing) {
            existing.totalCostUsd += Number(u._sum.costUsd || 0);
            existing.totalRequests += u._count.id;
        } else {
            userTotals.set(u.userId, {
                totalCostUsd: Number(u._sum.costUsd || 0),
                totalRequests: u._count.id,
                planId: u.planId,
            });
        }
    }

    // Get user details
    const userIds = Array.from(userTotals.keys());
    const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, email: true, name: true },
    });

    const userMap = new Map(users.map(u => [u.id, u]));

    // Get plan details for allowance calculation
    const planIds = Array.from(new Set(
        Array.from(userTotals.values())
            .map(u => u.planId)
            .filter((id): id is string => id !== null)
    ));

    const plans = await prisma.plan.findMany({
        where: { id: { in: planIds } },
        include: {
            planPrices: {
                where: { currency: 'GBP' },
            },
        },
    });

    const planMap = new Map(plans.map(p => [p.id, {
        ...p,
        monthlyPriceGbp: p.planPrices[0]?.amount || 0,
    }]));

    return Array.from(userTotals.entries())
        .map(([userId, data]) => {
            const user = userMap.get(userId);
            const plan = data.planId ? planMap.get(data.planId) : null;
            const planAllowanceUsd = plan ? gbpToUsd(plan.monthlyPriceGbp) : null;
            const pctOfAllowance = planAllowanceUsd
                ? (data.totalCostUsd / planAllowanceUsd) * 100
                : null;

            return {
                userId,
                userEmail: user?.email || "Unknown",
                userName: user?.name || null,
                planSlug: plan?.slug || null,
                planAllowanceUsd,
                totalRequests: data.totalRequests,
                totalCostUsd: data.totalCostUsd,
                pctOfAllowance,
                avgCostPerRequest: data.totalRequests > 0
                    ? data.totalCostUsd / data.totalRequests
                    : 0,
                isAboveThreshold: pctOfAllowance !== null
                    ? pctOfAllowance > USER_ABUSE_THRESHOLD_PCT * 100
                    : false,
            };
        })
        .sort((a, b) => b.totalCostUsd - a.totalCostUsd)
        .slice(0, limit);
}

/**
 * Get daily cost trend.
 */
export async function getCostTrend(days: number = 30): Promise<CostTrendPoint[]> {
    const startDate = getDateDaysAgo(days);

    // Get all usage logs in the period
    const logs = await prisma.usageLog.findMany({
        where: {
            createdAt: { gte: startDate },
        },
        select: {
            userId: true,
            costUsd: true,
            createdAt: true,
        },
    });

    // Group by date
    const dailyData = new Map<string, {
        totalCostUsd: number;
        totalRequests: number;
        users: Set<string>;
    }>();

    for (const log of logs) {
        const dateKey = log.createdAt.toISOString().split("T")[0];
        const existing = dailyData.get(dateKey);

        if (existing) {
            existing.totalCostUsd += Number(log.costUsd);
            existing.totalRequests += 1;
            existing.users.add(log.userId);
        } else {
            dailyData.set(dateKey, {
                totalCostUsd: Number(log.costUsd),
                totalRequests: 1,
                users: new Set([log.userId]),
            });
        }
    }

    // Convert to array and sort by date
    return Array.from(dailyData.entries())
        .map(([date, data]) => ({
            date,
            totalCostUsd: data.totalCostUsd,
            totalRequests: data.totalRequests,
            uniqueUsers: data.users.size,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Get all plan forecasts for dashboard.
 */
export async function getAllPlanForecasts(): Promise<PlanForecast[]> {
    const plans = await prisma.plan.findMany({
        where: { isActive: true },
        select: { id: true },
        orderBy: { displayOrder: "asc" },
    });

    const forecasts = await Promise.all(
        plans.map(p => getPlanForecast(p.id))
    );

    return forecasts.filter((f): f is PlanForecast => f !== null);
}

/**
 * Get overall platform cost summary.
 */
export async function getPlatformCostSummary(days: number = 30): Promise<{
    totalCostUsd: number;
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    activeUsers: number;
    avgCostPerUser: number;
    avgCostPerRequest: number;
    estimatedMonthlyRevenueUsd: number;
    estimatedMonthlyCostUsd: number;
    estimatedMarginUsd: number;
    estimatedMarginPct: number;
}> {
    const startDate = getDateDaysAgo(days);

    const [usage, activeUsers, subscriptions] = await Promise.all([
        prisma.usageLog.aggregate({
            where: { createdAt: { gte: startDate } },
            _count: { id: true },
            _sum: {
                inputTokens: true,
                outputTokens: true,
                costUsd: true,
            },
        }),
        prisma.usageLog.groupBy({
            by: ["userId"],
            where: { createdAt: { gte: startDate } },
        }),
        prisma.subscription.findMany({
            where: { status: "active" },
            include: { User: { select: { id: true } } },
        }),
    ]);

    // Get plan prices for revenue estimation
    const plans = await prisma.plan.findMany({
        where: { isActive: true },
        include: {
            planPrices: {
                where: { currency: 'GBP' },
            },
        },
    });

    const planPrices = new Map(plans.map(p => [p.slug, p.planPrices[0]?.amount || 0]));

    // Calculate estimated monthly revenue
    let estimatedMonthlyRevenueUsd = 0;
    for (const sub of subscriptions) {
        const priceGbp = planPrices.get(sub.plan) || 0;
        estimatedMonthlyRevenueUsd += gbpToUsd(priceGbp);
    }

    const totalCostUsd = Number(usage._sum.costUsd || 0);
    const totalRequests = usage._count.id || 0;
    const userCount = activeUsers.length || 1;

    // Project to monthly
    const dailyAvg = totalCostUsd / days;
    const estimatedMonthlyCostUsd = dailyAvg * 30;
    const estimatedMarginUsd = estimatedMonthlyRevenueUsd - estimatedMonthlyCostUsd;
    const estimatedMarginPct = estimatedMonthlyRevenueUsd > 0
        ? estimatedMarginUsd / estimatedMonthlyRevenueUsd
        : 0;

    return {
        totalCostUsd,
        totalRequests,
        totalInputTokens: usage._sum.inputTokens || 0,
        totalOutputTokens: usage._sum.outputTokens || 0,
        activeUsers: activeUsers.length,
        avgCostPerUser: totalCostUsd / userCount,
        avgCostPerRequest: totalRequests > 0 ? totalCostUsd / totalRequests : 0,
        estimatedMonthlyRevenueUsd,
        estimatedMonthlyCostUsd,
        estimatedMarginUsd,
        estimatedMarginPct,
    };
}
