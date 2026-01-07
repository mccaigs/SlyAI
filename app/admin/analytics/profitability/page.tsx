"use client";

import { useEffect, useState } from "react";
import {
    TrendingUp,
    TrendingDown,
    AlertTriangle,
    DollarSign,
    Users,
    Cpu,
    Activity,
    RefreshCw,
    ChevronRight,
} from "lucide-react";

interface PlatformSummary {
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
}

interface PlanForecast {
    planId: string;
    planSlug: string;
    planName: string;
    priceUsd: number;
    last7DaysCostUsd: number;
    last30DaysCostUsd: number;
    forecastedMonthlyCostUsd: number;
    marginUsd: number;
    marginPct: number;
    status: "healthy" | "watch" | "loss_making";
    activeUsersLast30Days: number;
    avgCostPerUserUsd: number;
}

interface ModelBreakdown {
    aiModelId: string;
    modelName: string;
    providerName: string;
    totalRequests: number;
    totalCostUsd: number;
    usageSharePct: number;
    costPer1kRequests: number;
}

interface UserOutlier {
    userId: string;
    userEmail: string;
    planSlug: string | null;
    totalRequests: number;
    totalCostUsd: number;
    pctOfAllowance: number | null;
    isAboveThreshold: boolean;
}

interface Alert {
    id: string;
    type: string;
    severity: "info" | "warning" | "critical";
    title: string;
    message: string;
    data: Record<string, unknown>;
}

interface AnalyticsData {
    platform: PlatformSummary;
    plans: PlanForecast[];
    models: ModelBreakdown[];
    topUsers: UserOutlier[];
    alerts: {
        items: Alert[];
        summary: { total: number; critical: number; warning: number };
    };
    meta: {
        periodDays: number;
        generatedAt: string;
    };
}

function formatCurrency(usd: number): string {
    return `$${usd.toFixed(2)}`;
}

function formatPercent(pct: number): string {
    return `${(pct * 100).toFixed(1)}%`;
}

function StatusBadge({ status }: { status: "healthy" | "watch" | "loss_making" }) {
    const config = {
        healthy: { bg: "bg-emerald-500/10", text: "text-emerald-500", label: "🟢 Healthy" },
        watch: { bg: "bg-amber-500/10", text: "text-amber-500", label: "🟡 Watch" },
        loss_making: { bg: "bg-red-500/10", text: "text-red-500", label: "🔴 Loss-Making" },
    };
    const { bg, text, label } = config[status];
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${bg} ${text}`}>
            {label}
        </span>
    );
}

function SeverityBadge({ severity }: { severity: "info" | "warning" | "critical" }) {
    const config = {
        info: { bg: "bg-blue-500/10", text: "text-blue-500" },
        warning: { bg: "bg-amber-500/10", text: "text-amber-500" },
        critical: { bg: "bg-red-500/10", text: "text-red-500" },
    };
    const { bg, text } = config[severity];
    return (
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${bg} ${text} capitalize`}>
            {severity}
        </span>
    );
}

export default function ProfitabilityDashboard() {
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/admin/analytics/profitability?days=30");
            if (!res.ok) throw new Error("Failed to load analytics");
            const json = await res.json();
            setData(json);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unknown error");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    if (loading) {
        return (
            <div className="flex h-[calc(100vh-64px)] items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="p-8">
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-6 text-center">
                    <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
                    <p className="mt-2 text-red-500">{error || "Failed to load data"}</p>
                    <button onClick={fetchData} className="mt-4 text-sm text-muted-foreground hover:underline">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    const { platform, plans, models, topUsers, alerts } = data;

    return (
        <div className="p-8 space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Profitability Dashboard</h1>
                    <p className="text-muted-foreground">
                        Financial health overview • Last 30 days
                    </p>
                </div>
                <button
                    onClick={fetchData}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {/* Alerts Banner */}
            {alerts.summary.critical > 0 && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="h-5 w-5 text-red-500" />
                        <div>
                            <h3 className="font-semibold text-red-500">
                                {alerts.summary.critical} Critical Alert{alerts.summary.critical > 1 ? "s" : ""}
                            </h3>
                            <p className="text-sm text-red-400">
                                Immediate attention required. View alerts below.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Platform Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-emerald-500/10 p-2">
                            <DollarSign className="h-5 w-5 text-emerald-500" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">Est. Monthly Revenue</p>
                            <p className="text-2xl font-bold">{formatCurrency(platform.estimatedMonthlyRevenueUsd)}</p>
                        </div>
                    </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-red-500/10 p-2">
                            <Cpu className="h-5 w-5 text-red-500" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">Est. Monthly AI Cost</p>
                            <p className="text-2xl font-bold">{formatCurrency(platform.estimatedMonthlyCostUsd)}</p>
                        </div>
                    </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center gap-3">
                        <div className={`rounded-lg p-2 ${platform.estimatedMarginPct >= 0.15 ? "bg-emerald-500/10" : "bg-amber-500/10"}`}>
                            {platform.estimatedMarginPct >= 0 ? (
                                <TrendingUp className={`h-5 w-5 ${platform.estimatedMarginPct >= 0.15 ? "text-emerald-500" : "text-amber-500"}`} />
                            ) : (
                                <TrendingDown className="h-5 w-5 text-red-500" />
                            )}
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">Est. Margin</p>
                            <p className="text-2xl font-bold">
                                {formatCurrency(platform.estimatedMarginUsd)}
                                <span className="ml-2 text-sm text-muted-foreground">
                                    ({formatPercent(platform.estimatedMarginPct)})
                                </span>
                            </p>
                        </div>
                    </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-500/10 p-2">
                            <Users className="h-5 w-5 text-blue-500" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">Active Users</p>
                            <p className="text-2xl font-bold">{platform.activeUsers}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Plan Profitability Table */}
            <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border p-4">
                    <h2 className="text-lg font-semibold">Plan Profitability</h2>
                    <p className="text-sm text-muted-foreground">Revenue vs cost by subscription tier</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted/50">
                                <th className="px-4 py-3 text-left font-medium">Plan</th>
                                <th className="px-4 py-3 text-right font-medium">Price</th>
                                <th className="px-4 py-3 text-right font-medium">Forecast Cost</th>
                                <th className="px-4 py-3 text-right font-medium">Margin</th>
                                <th className="px-4 py-3 text-center font-medium">Status</th>
                                <th className="px-4 py-3 text-right font-medium">Users</th>
                                <th className="px-4 py-3 text-right font-medium">$/User</th>
                            </tr>
                        </thead>
                        <tbody>
                            {plans.map((plan) => (
                                <tr key={plan.planId} className="border-b border-border hover:bg-muted/30">
                                    <td className="px-4 py-3 font-medium">{plan.planName}</td>
                                    <td className="px-4 py-3 text-right">{formatCurrency(plan.priceUsd)}</td>
                                    <td className="px-4 py-3 text-right">{formatCurrency(plan.forecastedMonthlyCostUsd)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <span className={plan.marginUsd >= 0 ? "text-emerald-500" : "text-red-500"}>
                                            {formatCurrency(plan.marginUsd)} ({formatPercent(plan.marginPct)})
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <StatusBadge status={plan.status} />
                                    </td>
                                    <td className="px-4 py-3 text-right">{plan.activeUsersLast30Days}</td>
                                    <td className="px-4 py-3 text-right">{formatCurrency(plan.avgCostPerUserUsd)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Two Column Layout */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* Model Cost Breakdown */}
                <div className="rounded-xl border border-border bg-card">
                    <div className="border-b border-border p-4">
                        <h2 className="text-lg font-semibold">Model Cost Breakdown</h2>
                        <p className="text-sm text-muted-foreground">Cost distribution by AI model</p>
                    </div>
                    <div className="divide-y divide-border">
                        {models.slice(0, 8).map((model) => (
                            <div key={model.aiModelId} className="flex items-center justify-between p-4">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{model.modelName}</p>
                                    <p className="text-xs text-muted-foreground">{model.providerName}</p>
                                </div>
                                <div className="ml-4 text-right">
                                    <p className="font-medium">{formatCurrency(model.totalCostUsd)}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {model.usageSharePct.toFixed(1)}% • {model.totalRequests.toLocaleString()} req
                                    </p>
                                </div>
                            </div>
                        ))}
                        {models.length === 0 && (
                            <div className="p-8 text-center text-muted-foreground">
                                No model usage data yet
                            </div>
                        )}
                    </div>
                </div>

                {/* Top Users */}
                <div className="rounded-xl border border-border bg-card">
                    <div className="border-b border-border p-4">
                        <h2 className="text-lg font-semibold">Top Cost Users</h2>
                        <p className="text-sm text-muted-foreground">Highest AI consumers by cost</p>
                    </div>
                    <div className="divide-y divide-border">
                        {topUsers.slice(0, 8).map((user) => (
                            <div key={user.userId} className="flex items-center justify-between p-4">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{user.userEmail}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {user.planSlug || "Unknown plan"} • {user.totalRequests.toLocaleString()} requests
                                    </p>
                                </div>
                                <div className="ml-4 text-right">
                                    <p className={`font-medium ${user.isAboveThreshold ? "text-red-500" : ""}`}>
                                        {formatCurrency(user.totalCostUsd)}
                                    </p>
                                    {user.pctOfAllowance !== null && (
                                        <p className={`text-xs ${user.pctOfAllowance > 50 ? "text-amber-500" : "text-muted-foreground"}`}>
                                            {user.pctOfAllowance.toFixed(0)}% of allowance
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                        {topUsers.length === 0 && (
                            <div className="p-8 text-center text-muted-foreground">
                                No usage data yet
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Alerts Section */}
            <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border p-4">
                    <h2 className="text-lg font-semibold">Active Alerts</h2>
                    <p className="text-sm text-muted-foreground">
                        {alerts.summary.total} total • {alerts.summary.critical} critical • {alerts.summary.warning} warning
                    </p>
                </div>
                <div className="divide-y divide-border">
                    {alerts.items.slice(0, 10).map((alert) => (
                        <div key={alert.id} className="flex items-start gap-4 p-4">
                            <SeverityBadge severity={alert.severity} />
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{alert.title}</p>
                                <p className="text-sm text-muted-foreground">{alert.message}</p>
                            </div>
                            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                        </div>
                    ))}
                    {alerts.items.length === 0 && (
                        <div className="p-8 text-center text-muted-foreground">
                            <Activity className="mx-auto h-8 w-8 mb-2" />
                            No active alerts
                        </div>
                    )}
                </div>
            </div>

            {/* Footer */}
            <div className="text-center text-xs text-muted-foreground">
                Last updated: {new Date(data.meta.generatedAt).toLocaleString()}
            </div>
        </div>
    );
}
