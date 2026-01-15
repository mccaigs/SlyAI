"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertTriangle, TrendingUp, DollarSign, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface CostSummaryData {
    estimatedMonthlyCostUsd: number;
    planPriceGbp: number | null;
    planPriceUsd: number | null;
    planPriceEur: number | null;
    marginPercentUsd: number | null;
    marginPercentGbp: number | null;
    marginPercentEur: number | null;
    breakdown: {
        modelId: string;
        modelName: string;
        estimatedTokensPerMonth: number;
        estimatedCostUsd: number;
    }[];
}

interface PlanCostSummaryProps {
    planId: string;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
    GBP: "£",
    USD: "$",
    EUR: "€",
};

const SAFE_MARGIN_THRESHOLD = 60; // Warn if margin < 60%

export function PlanCostSummary({ planId }: PlanCostSummaryProps) {
    const [summary, setSummary] = useState<CostSummaryData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Poll for updates every 5 seconds to keep it in sync
    useEffect(() => {
        async function fetchSummary() {
            try {
                const response = await fetch(`/api/admin/plans/${planId}/cost-summary`);
                if (!response.ok) throw new Error("Failed to load cost summary");

                const data = await response.json();
                setSummary(data);
                setError(null);
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            } catch (_err) {
                setError("Failed to load");
            } finally {
                setLoading(false);
            }
        }

        fetchSummary();
        const interval = setInterval(fetchSummary, 5000);
        return () => clearInterval(interval);
    }, [planId]);

    if (loading) {
        return (
            <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-border/40 bg-muted/20">
                    <div className="flex items-center gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <DollarSign className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold tracking-tight">Cost & Margin</h2>
                        </div>
                    </div>
                </div>
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            </div>
        );
    }

    if (error || !summary) {
        return (
            <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-border/40 bg-muted/20">
                    <div className="flex items-center gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <DollarSign className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold tracking-tight">Cost & Margin</h2>
                        </div>
                    </div>
                </div>
                <div className="p-6 text-center text-sm text-muted-foreground">
                    {error || "No data available"}
                </div>
            </div>
        );
    }

    const hasUsdPrice = summary.planPriceUsd !== null && summary.marginPercentUsd !== null;
    const hasGbpPrice = summary.planPriceGbp !== null && summary.marginPercentGbp !== null;
    const hasEurPrice = summary.planPriceEur !== null && summary.marginPercentEur !== null;

    // Determine overall health based on best margin
    const bestMargin = Math.max(
        summary.marginPercentUsd ?? 0,
        summary.marginPercentGbp ?? 0,
        summary.marginPercentEur ?? 0
    );
    const isHealthy = bestMargin >= SAFE_MARGIN_THRESHOLD;

    return (
        <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-border/40 bg-muted/20">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                            <DollarSign className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                            <h2 className="font-semibold tracking-tight">Cost & Margin</h2>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                Live-calculated
                            </p>
                        </div>
                    </div>
                    <RefreshCw className="h-3.5 w-3.5 text-muted-foreground/50 animate-spin" style={{ animationDuration: '3s' }} />
                </div>
            </div>

            {/* Content */}
            <div className="p-5 space-y-5">
                {/* Estimated Infrastructure Cost */}
                <div className="rounded-xl bg-muted/30 border border-border/30 p-4">
                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Est. Monthly Infra Cost
                    </div>
                    <div className="text-3xl font-bold text-foreground tracking-tight">
                        ${summary.estimatedMonthlyCostUsd.toFixed(2)}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                        per user / per month (AI only)
                    </div>
                </div>

                {/* Margin Breakdown by Currency */}
                <div className="space-y-2.5">
                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        Margin by Currency
                    </div>
                    <div className="space-y-2">
                        {hasGbpPrice && (
                            <MarginCard
                                currency="GBP"
                                price={summary.planPriceGbp!}
                                marginPercent={summary.marginPercentGbp!}
                                costUsd={summary.estimatedMonthlyCostUsd}
                            />
                        )}
                        {hasUsdPrice && (
                            <MarginCard
                                currency="USD"
                                price={summary.planPriceUsd!}
                                marginPercent={summary.marginPercentUsd!}
                                costUsd={summary.estimatedMonthlyCostUsd}
                            />
                        )}
                        {hasEurPrice && (
                            <MarginCard
                                currency="EUR"
                                price={summary.planPriceEur!}
                                marginPercent={summary.marginPercentEur!}
                                costUsd={summary.estimatedMonthlyCostUsd}
                            />
                        )}

                        {!hasGbpPrice && !hasUsdPrice && !hasEurPrice && (
                            <div className="text-sm text-muted-foreground text-center py-4 rounded-lg bg-muted/20">
                                No pricing configured
                            </div>
                        )}
                    </div>
                </div>

                {/* Health Warning */}
                {!isHealthy && bestMargin > 0 && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 flex items-start gap-2.5 text-sm text-red-500">
                        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                        <div>
                            <strong>Low margin!</strong> Consider increasing price or reducing token limits.
                        </div>
                    </div>
                )}

                {/* Model Breakdown */}
                {summary.breakdown.length > 0 && (
                    <div className="space-y-2.5">
                        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                            Cost Breakdown
                        </div>
                        <div className="rounded-lg bg-muted/20 border border-border/30 divide-y divide-border/30">
                            {summary.breakdown.map((item) => (
                                <div
                                    key={item.modelId}
                                    className="flex items-center justify-between px-3 py-2 text-xs"
                                >
                                    <div className="truncate text-muted-foreground max-w-[140px]">{item.modelName}</div>
                                    <div className="font-mono font-medium text-foreground">
                                        ${item.estimatedCostUsd.toFixed(2)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Help Text */}
                <div className="text-[11px] text-muted-foreground space-y-0.5 pt-3 border-t border-border/30">
                    <p>• Cost assumes average usage patterns</p>
                    <p>• Actual costs vary per user</p>
                    <p>• Margin should be &gt;60% for sustainability</p>
                </div>
            </div>
        </div>
    );
}

function MarginCard({
    currency,
    price,
    marginPercent,
    costUsd,
}: {
    currency: string;
    price: number;
    marginPercent: number;
    costUsd: number;
}) {
    const isHealthy = marginPercent >= SAFE_MARGIN_THRESHOLD;
    const symbol = CURRENCY_SYMBOLS[currency];
    const priceDisplay = (price / 100).toFixed(2);

    return (
        <div className={cn(
            "rounded-lg border p-3 transition-colors",
            isHealthy
                ? "border-green-500/30 bg-green-500/[0.03]"
                : "border-amber-500/30 bg-amber-500/[0.03]"
        )}>
            <div className="flex items-center justify-between mb-1.5">
                <div className="text-sm font-semibold">
                    {symbol}{priceDisplay} <span className="text-muted-foreground font-normal text-xs">{currency}</span>
                </div>
                <div className={cn(
                    "text-xs font-bold px-2 py-0.5 rounded-full",
                    isHealthy
                        ? "bg-green-500/15 text-green-600 dark:text-green-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                )}>
                    {marginPercent.toFixed(1)}%
                </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <TrendingUp className="h-3 w-3" />
                Margin after ${costUsd.toFixed(2)} cost
            </div>
        </div>
    );
}
