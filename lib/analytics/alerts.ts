/**
 * Cost Alerting System
 * 
 * Server-side alert generation for cost anomalies.
 * Produces structured events ready for future Slack/Email hooks.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import {
    getPlanForecast,
    getModelCostBreakdown,
    getTopCostUsers,
    type PlanForecast,
    type ModelCostBreakdown,
    type UserCostOutlier,
} from "./cost-analytics";

// ============================================================
// TYPES
// ============================================================

export type AlertType =
    | "margin_low"
    | "cost_spike"
    | "user_abuse"
    | "loss_projected"
    | "model_expensive";

export type AlertSeverity = "info" | "warning" | "critical";

export interface CostAlert {
    id: string;
    type: AlertType;
    severity: AlertSeverity;
    planId?: string;
    planSlug?: string;
    modelId?: string;
    modelName?: string;
    userId?: string;
    userEmail?: string;
    title: string;
    message: string;
    data: Record<string, unknown>;
    createdAt: Date;
    acknowledged: boolean;
}

export interface AlertCheckResult {
    alerts: CostAlert[];
    checkedAt: Date;
    summary: {
        total: number;
        critical: number;
        warning: number;
        info: number;
    };
}

// ============================================================
// THRESHOLDS
// ============================================================

const THRESHOLDS = {
    // Margin thresholds
    MARGIN_CRITICAL: 0.0,      // 0% or below = critical
    MARGIN_WARNING: 0.15,      // Below 15% = warning
    MARGIN_INFO: 0.25,         // Below 25% = info

    // User abuse
    USER_ABUSE_CRITICAL: 0.80, // 80%+ of allowance = critical
    USER_ABUSE_WARNING: 0.50,  // 50%+ = warning

    // Model cost share
    MODEL_EXPENSIVE_SHARE: 0.40, // Model consuming 40%+ of total cost

    // Cost spike (vs 7-day average)
    COST_SPIKE_CRITICAL: 3.0,  // 3x normal = critical
    COST_SPIKE_WARNING: 2.0,   // 2x normal = warning
};

// ============================================================
// ALERT GENERATORS
// ============================================================

function createAlert(
    type: AlertType,
    severity: AlertSeverity,
    title: string,
    message: string,
    data: Record<string, unknown>
): CostAlert {
    return {
        id: generateId(),
        type,
        severity,
        title,
        message,
        data,
        createdAt: new Date(),
        acknowledged: false,
        ...data,
    } as CostAlert;
}

/**
 * Check plan margins for alerts.
 */
async function checkPlanMargins(): Promise<CostAlert[]> {
    const alerts: CostAlert[] = [];

    const plans = await prisma.plan.findMany({
        where: { isActive: true },
        select: { id: true },
    });

    for (const plan of plans) {
        const forecast = await getPlanForecast(plan.id);
        if (!forecast) continue;

        const { marginPct, planSlug, planName, marginUsd, forecastedMonthlyCostUsd, priceUsd } = forecast;

        if (marginPct <= THRESHOLDS.MARGIN_CRITICAL) {
            alerts.push(createAlert(
                "loss_projected",
                "critical",
                `🔴 ${planName} is Loss-Making`,
                `Plan "${planName}" is projected to lose $${Math.abs(marginUsd).toFixed(2)}/month. Forecasted cost: $${forecastedMonthlyCostUsd.toFixed(2)}, Revenue: $${priceUsd.toFixed(2)}.`,
                {
                    planId: plan.id,
                    planSlug,
                    marginPct,
                    marginUsd,
                    forecastedMonthlyCostUsd,
                    priceUsd,
                }
            ));
        } else if (marginPct < THRESHOLDS.MARGIN_WARNING) {
            alerts.push(createAlert(
                "margin_low",
                "warning",
                `🟡 ${planName} has Low Margin`,
                `Plan "${planName}" margin is ${(marginPct * 100).toFixed(1)}%. Consider reviewing model assignments or pricing.`,
                {
                    planId: plan.id,
                    planSlug,
                    marginPct,
                    marginUsd,
                    forecastedMonthlyCostUsd,
                }
            ));
        } else if (marginPct < THRESHOLDS.MARGIN_INFO) {
            alerts.push(createAlert(
                "margin_low",
                "info",
                `${planName} Margin Below Target`,
                `Plan "${planName}" margin is ${(marginPct * 100).toFixed(1)}%, below the 25% target.`,
                {
                    planId: plan.id,
                    planSlug,
                    marginPct,
                }
            ));
        }
    }

    return alerts;
}

/**
 * Check for user abuse (high usage relative to plan).
 */
async function checkUserAbuse(): Promise<CostAlert[]> {
    const alerts: CostAlert[] = [];

    const topUsers = await getTopCostUsers(50, 30);

    for (const user of topUsers) {
        if (user.pctOfAllowance === null) continue;

        const pctDecimal = user.pctOfAllowance / 100;

        if (pctDecimal >= THRESHOLDS.USER_ABUSE_CRITICAL) {
            alerts.push(createAlert(
                "user_abuse",
                "critical",
                `🔴 User Consuming ${user.pctOfAllowance.toFixed(0)}% of Plan`,
                `User ${user.userEmail} has consumed $${user.totalCostUsd.toFixed(2)} (${user.pctOfAllowance.toFixed(0)}% of ${user.planSlug} allowance).`,
                {
                    userId: user.userId,
                    userEmail: user.userEmail,
                    planSlug: user.planSlug,
                    totalCostUsd: user.totalCostUsd,
                    pctOfAllowance: user.pctOfAllowance,
                    totalRequests: user.totalRequests,
                }
            ));
        } else if (pctDecimal >= THRESHOLDS.USER_ABUSE_WARNING) {
            alerts.push(createAlert(
                "user_abuse",
                "warning",
                `🟡 High Usage User: ${user.userEmail}`,
                `User has consumed ${user.pctOfAllowance.toFixed(0)}% of their plan's value.`,
                {
                    userId: user.userId,
                    userEmail: user.userEmail,
                    planSlug: user.planSlug,
                    totalCostUsd: user.totalCostUsd,
                    pctOfAllowance: user.pctOfAllowance,
                }
            ));
        }
    }

    return alerts;
}

/**
 * Check for expensive models dominating costs.
 */
async function checkExpensiveModels(): Promise<CostAlert[]> {
    const alerts: CostAlert[] = [];

    const modelBreakdown = await getModelCostBreakdown(undefined, 30);

    for (const model of modelBreakdown) {
        if (model.usageSharePct >= THRESHOLDS.MODEL_EXPENSIVE_SHARE * 100) {
            alerts.push(createAlert(
                "model_expensive",
                "warning",
                `🟡 Model "${model.modelName}" Consuming ${model.usageSharePct.toFixed(0)}% of Costs`,
                `${model.modelName} (${model.providerName}) accounts for ${model.usageSharePct.toFixed(0)}% of total AI costs ($${model.totalCostUsd.toFixed(2)}).`,
                {
                    modelId: model.aiModelId,
                    modelName: model.modelName,
                    providerName: model.providerName,
                    usageSharePct: model.usageSharePct,
                    totalCostUsd: model.totalCostUsd,
                    totalRequests: model.totalRequests,
                    costPer1kRequests: model.costPer1kRequests,
                }
            ));
        }
    }

    return alerts;
}

/**
 * Check for cost spikes compared to historical average.
 */
async function checkCostSpikes(): Promise<CostAlert[]> {
    const alerts: CostAlert[] = [];

    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Get yesterday's cost
    const yesterdayCost = await prisma.usageLog.aggregate({
        where: {
            createdAt: {
                gte: yesterday,
                lt: today,
            },
        },
        _sum: { costUsd: true },
    });

    // Get 7-day average (excluding yesterday)
    const weekCost = await prisma.usageLog.aggregate({
        where: {
            createdAt: {
                gte: weekAgo,
                lt: yesterday,
            },
        },
        _sum: { costUsd: true },
    });

    const yesterdayTotal = Number(yesterdayCost._sum.costUsd || 0);
    const weekTotal = Number(weekCost._sum.costUsd || 0);
    const weekAvg = weekTotal / 6; // 6 days (excluding yesterday)

    if (weekAvg > 0) {
        const ratio = yesterdayTotal / weekAvg;

        if (ratio >= THRESHOLDS.COST_SPIKE_CRITICAL) {
            alerts.push(createAlert(
                "cost_spike",
                "critical",
                `🔴 Cost Spike: ${ratio.toFixed(1)}x Normal`,
                `Yesterday's cost ($${yesterdayTotal.toFixed(2)}) was ${ratio.toFixed(1)}x the 7-day average ($${weekAvg.toFixed(2)}).`,
                {
                    yesterdayCostUsd: yesterdayTotal,
                    weekAvgCostUsd: weekAvg,
                    ratio,
                }
            ));
        } else if (ratio >= THRESHOLDS.COST_SPIKE_WARNING) {
            alerts.push(createAlert(
                "cost_spike",
                "warning",
                `🟡 Elevated Costs Yesterday`,
                `Yesterday's cost was ${ratio.toFixed(1)}x the 7-day average.`,
                {
                    yesterdayCostUsd: yesterdayTotal,
                    weekAvgCostUsd: weekAvg,
                    ratio,
                }
            ));
        }
    }

    return alerts;
}

// ============================================================
// MAIN ALERT CHECK
// ============================================================

/**
 * Run all alert checks and return combined results.
 * This should be called periodically (e.g., hourly via cron).
 */
export async function runAlertChecks(): Promise<AlertCheckResult> {
    const checkedAt = new Date();

    const [marginAlerts, userAlerts, modelAlerts, spikeAlerts] = await Promise.all([
        checkPlanMargins(),
        checkUserAbuse(),
        checkExpensiveModels(),
        checkCostSpikes(),
    ]);

    const alerts = [
        ...marginAlerts,
        ...userAlerts,
        ...modelAlerts,
        ...spikeAlerts,
    ].sort((a, b) => {
        // Sort by severity (critical first)
        const severityOrder = { critical: 0, warning: 1, info: 2 };
        return severityOrder[a.severity] - severityOrder[b.severity];
    });

    return {
        alerts,
        checkedAt,
        summary: {
            total: alerts.length,
            critical: alerts.filter(a => a.severity === "critical").length,
            warning: alerts.filter(a => a.severity === "warning").length,
            info: alerts.filter(a => a.severity === "info").length,
        },
    };
}

/**
 * Get alerts for a specific plan.
 */
export async function getPlanAlerts(planId: string): Promise<CostAlert[]> {
    const result = await runAlertChecks();
    return result.alerts.filter(a => a.planId === planId);
}

/**
 * Store alerts for historical tracking.
 * Call this after runAlertChecks() to persist.
 */
export async function persistAlerts(alerts: CostAlert[]): Promise<void> {
    // For now, we'll log to AdminAuditLog
    // In future, create a dedicated CostAlert table
    for (const alert of alerts.filter(a => a.severity !== "info")) {
        await prisma.adminAuditLog.create({
            data: {
                id: generateId(),
                adminId: "system",
                action: `alert.${alert.type}`,
                targetType: alert.planId ? "Plan" : alert.userId ? "User" : "System",
                targetId: alert.planId || alert.userId || "platform",
                summary: alert.title,
                metadata: JSON.parse(JSON.stringify(alert.data)),
            },
        });
    }
}
