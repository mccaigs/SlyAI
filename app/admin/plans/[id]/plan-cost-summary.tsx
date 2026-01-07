"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertTriangle, TrendingUp, DollarSign } from "lucide-react";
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
            } catch (err) {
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
            <div className="rounded-xl border border-border bg-card p-6">
                <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            </div>
        );
    }

    if (error || !summary) {
        return (
            <div className="rounded-xl border border-border bg-card p-6">
                <div className="text-center text-sm text-muted-foreground">
                    {error || "No data"}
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
        <div className="rounded-xl border border-border bg-card p-6 space-y-6 sticky top-4">
            {/* Header */}
            <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-primary" />
                    Cost & Margin Summary
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                    Live-calculated based on models, tokens, and pricing
                </p>
            </div>

            {/* Estimated Infrastructure Cost */}
            <div className="rounded-lg bg-muted/30 p-4">
                <div className="text-xs text-muted-foreground mb-1">Estimated Monthly Infra Cost</div>
                <div className="text-2xl font-bold text-foreground">
                    ${summary.estimatedMonthlyCostUsd.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                    per user / per month (AI only)
                </div>
            </div>

            {/* Margin Breakdown by Currency */}
            <div className="space-y-3">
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
                    <div className="text-sm text-muted-foreground text-center py-4">
                        No pricing configured
                    </div>
                )}
            </div>

            {/* Health Warning */}
            {!isHealthy && bestMargin > 0 && (
                <div className="rounded-lg bg-red-500/10 p-3 flex items-start gap-2 text-sm text-red-500">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                    <div>
                        <strong>Low margin warning!</strong> Consider increasing price or reducing token limits.
                    </div>
                </div>
            )}

            {/* Model Breakdown */}
            {summary.breakdown.length > 0 && (
                <div className="space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground uppercase">
                        Cost Breakdown
                    </div>
                    <div className="space-y-1.5">
                        {summary.breakdown.map((item) => (
                            <div
                                key={item.modelId}
                                className="flex items-center justify-between text-xs"
                            >
                                <div className="truncate text-muted-foreground">{item.modelName}</div>
                                <div className="font-mono text-foreground">
                                    ${item.estimatedCostUsd.toFixed(2)}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Help Text */}
            <div className="text-xs text-muted-foreground space-y-1 pt-4 border-t border-border">
                <p>• Cost assumes average usage patterns</p>
                <p>• Actual costs vary per user</p>
                <p>• Margin should be &gt;60% for sustainability</p>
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
            "rounded-lg border p-3",
            isHealthy
                ? "border-green-500/30 bg-green-500/5"
                : "border-amber-500/30 bg-amber-500/5"
        )}>
            <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-semibold">
                    {symbol}{priceDisplay} {currency}
                </div>
                <div className={cn(
                    "text-xs font-bold px-2 py-0.5 rounded-full",
                    isHealthy
                        ? "bg-green-500/20 text-green-600"
                        : "bg-amber-500/20 text-amber-600"
                )}>
                    {marginPercent.toFixed(1)}%
                </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <TrendingUp className="h-3 w-3" />
                Margin after ${costUsd.toFixed(2)} infra cost
            </div>
        </div>
    );
}
