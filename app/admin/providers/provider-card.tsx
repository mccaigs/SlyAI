"use client";

import { Power, AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface ApiProvider {
    id: string;
    slug: string;
    name: string;
    baseUrl: string | null;
    isEnabled: boolean;
    monthlyBudgetCents: number | null;
    currentSpendCents: number;
    isKilled: boolean;
}

interface ProviderCardProps {
    provider: ApiProvider;
}

export function ProviderCard({ provider }: ProviderCardProps) {
    const spendPercentage = provider.monthlyBudgetCents
        ? (provider.currentSpendCents / provider.monthlyBudgetCents) * 100
        : 0;

    return (
        <div
            className={cn(
                "rounded-xl border bg-card p-6",
                provider.isKilled ? "border-red-500 bg-red-500/5" : "border-border",
                !provider.isEnabled && !provider.isKilled && "opacity-60"
            )}
        >
            <div className="mb-4 flex items-start justify-between">
                <div>
                    <h3 className="text-lg font-semibold">{provider.name}</h3>
                    <p className="text-sm text-muted-foreground">{provider.slug}</p>
                </div>
                <div className="flex items-center gap-2">
                    {provider.isKilled && (
                        <span className="flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500">
                            <AlertTriangle className="h-3 w-3" />
                            KILLED
                        </span>
                    )}
                    <Power
                        className={cn(
                            "h-5 w-5",
                            provider.isEnabled && !provider.isKilled ? "text-green-500" : "text-muted-foreground"
                        )}
                    />
                </div>
            </div>

            {/* Cost tracking */}
            {provider.monthlyBudgetCents && (
                <div className="mb-4">
                    <div className="mb-1 flex justify-between text-sm">
                        <span className="text-muted-foreground">Monthly Spend</span>
                        <span>
                            ${(provider.currentSpendCents / 100).toFixed(2)} / ${(provider.monthlyBudgetCents / 100).toFixed(2)}
                        </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                            className={cn(
                                "h-full rounded-full transition-all",
                                spendPercentage >= 90 ? "bg-red-500" : spendPercentage >= 70 ? "bg-yellow-500" : "bg-green-500"
                            )}
                            style={{ width: `${Math.min(spendPercentage, 100)}%` }}
                        />
                    </div>
                </div>
            )}

            <div className="flex items-center justify-between border-t border-border pt-4">
                <button className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <RefreshCw className="h-3 w-3" />
                    Rotate Key
                </button>
                <a
                    href={`/admin/providers/${provider.id}`}
                    className="text-sm text-primary hover:underline"
                >
                    Configure
                </a>
            </div>
        </div>
    );
}
