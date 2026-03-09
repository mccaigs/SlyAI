"use client";

import { useState, useEffect, useCallback } from "react";
import {
    RefreshCw,
    Wallet,
    ExternalLink,
    AlertCircle,
    CheckCircle2,
    AlertTriangle,
    XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Balance data from the API
 * Uses /credits endpoint as the ONLY authoritative billing source
 */
interface BalanceData {
    creditBalanceUsd: number;    // remaining_credits - ALWAYS use this for balance display
    usedUsd: number;             // used_credits
    totalUsd: number;            // total_credits
}

/**
 * Component state
 */
type CardState = "loading" | "success" | "error";

/**
 * Health status thresholds (in USD)
 */
const HEALTH_THRESHOLDS = {
    HEALTHY: 10,  // > $10 = healthy
    LOW: 1,       // $1-$10 = low
    // <= $1 = critical
} as const;

/**
 * Auto-refresh interval (5 minutes)
 */
const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000;

/**
 * Format currency for display
 */
function formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
}

/**
 * Format relative time
 */
function formatRelativeTime(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

/**
 * Get health status based on credit_balance (the ONLY source of truth)
 * Critical badge is driven ONLY by creditBalanceUsd
 */
function getHealthStatus(creditBalanceUsd: number): {
    status: "healthy" | "low" | "critical";
    color: string;
    bgColor: string;
    icon: typeof CheckCircle2;
    label: string;
} {
    if (creditBalanceUsd >= HEALTH_THRESHOLDS.HEALTHY) {
        return {
            status: "healthy",
            color: "text-green-500",
            bgColor: "bg-green-500/10",
            icon: CheckCircle2,
            label: "Healthy",
        };
    }
    if (creditBalanceUsd > HEALTH_THRESHOLDS.LOW) {
        return {
            status: "low",
            color: "text-yellow-500",
            bgColor: "bg-yellow-500/10",
            icon: AlertTriangle,
            label: "Low Balance",
        };
    }
    return {
        status: "critical",
        color: "text-red-500",
        bgColor: "bg-red-500/10",
        icon: XCircle,
        label: "Critical",
    };
}

/**
 * Loading skeleton component
 */
function LoadingSkeleton() {
    return (
        <div className="animate-pulse space-y-4">
            <div className="flex items-center justify-between">
                <div className="h-6 w-32 rounded bg-muted" />
                <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
            <div className="space-y-3">
                <div className="h-10 w-24 rounded bg-muted" />
                <div className="h-2 w-full rounded-full bg-muted" />
                <div className="flex justify-between">
                    <div className="h-4 w-20 rounded bg-muted" />
                    <div className="h-4 w-20 rounded bg-muted" />
                </div>
            </div>
        </div>
    );
}

/**
 * Error state component
 */
function ErrorState({
    message,
    onRetry
}: {
    message: string;
    onRetry: () => void;
}) {
    return (
        <div className="flex flex-col items-center justify-center py-6 text-center">
            <AlertCircle className="mb-3 h-10 w-10 text-red-500" />
            <p className="mb-1 text-sm font-medium text-foreground">
                Failed to load balance
            </p>
            <p className="mb-4 text-xs text-muted-foreground">
                {message}
            </p>
            <button
                onClick={onRetry}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
                <RefreshCw className="h-4 w-4" />
                Retry
            </button>
        </div>
    );
}

/**
 * OpenRouter Balance Card Component
 * 
 * Displays the current OpenRouter account balance with:
 * - Auto-fetch on mount
 * - Manual refresh button
 * - Auto-refresh every 5 minutes
 * - Loading skeleton
 * - Error state with retry
 * - Health status badge
 * - Usage progress bar
 */
export function OpenRouterBalanceCard() {
    const [state, setState] = useState<CardState>("loading");
    const [data, setData] = useState<BalanceData | null>(null);
    const [error, setError] = useState<string>("");
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<string>("");

    /**
     * Fetch balance from API
     */
    const fetchBalance = useCallback(async (showRefreshIndicator = false) => {
        if (showRefreshIndicator) {
            setIsRefreshing(true);
        } else {
            setState("loading");
        }
        setError("");

        try {
            const response = await fetch("/api/admin/openrouter", {
                method: "GET",
                credentials: "include",
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP ${response.status}`);
            }

            const result = await response.json();
            setData(result.balance);
            setLastUpdated(new Date().toISOString());
            setState("success");

            // Show toast alert if balance is critical (based on credit_balance only)
            const bal = result.balance;
            if (bal.creditBalanceUsd <= HEALTH_THRESHOLDS.LOW) {
                // Using native notification if available, otherwise console
                if (typeof window !== "undefined" && "Notification" in window) {
                    if (Notification.permission === "granted") {
                        new Notification("⚠️ Low OpenRouter Balance", {
                            body: `Balance: ${formatCurrency(bal.creditBalanceUsd)}`,
                            icon: "/favicon.ico",
                        });
                    }
                }
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            setError(message);
            setState("error");
        } finally {
            setIsRefreshing(false);
        }
    }, []);

    /**
     * Initial fetch and auto-refresh setup
     */
    useEffect(() => {
        fetchBalance();

        // Set up auto-refresh interval
        const interval = setInterval(() => {
            fetchBalance(true);
        }, AUTO_REFRESH_INTERVAL);

        return () => clearInterval(interval);
    }, [fetchBalance]);

    /**
     * Handle manual refresh
     */
    const handleRefresh = () => {
        fetchBalance(true);
    };

    /**
     * Calculate usage percentage based on total credits
     */
    const usagePercentage = data !== null && data.totalUsd > 0
        ? (data.usedUsd / data.totalUsd) * 100
        : 0;

    // Health status is driven ONLY by credit_balance
    const healthStatus = data !== null ? getHealthStatus(data.creditBalanceUsd) : null;
    const HealthIcon = healthStatus?.icon ?? CheckCircle2;

    return (
        <div className="rounded-xl border border-border bg-card p-6">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-muted-foreground" />
                    <h3 className="text-lg font-semibold">OpenRouter Balance</h3>
                </div>
                <div className="flex items-center gap-2">
                    {healthStatus && state === "success" && (
                        <span
                            className={cn(
                                "flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                                healthStatus.bgColor,
                                healthStatus.color
                            )}
                        >
                            <HealthIcon className="h-3 w-3" />
                            {healthStatus.label}
                        </span>
                    )}
                    <button
                        onClick={handleRefresh}
                        disabled={isRefreshing || state === "loading"}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 transition-colors"
                        title="Refresh balance"
                    >
                        <RefreshCw
                            className={cn(
                                "h-4 w-4",
                                isRefreshing && "animate-spin"
                            )}
                        />
                    </button>
                </div>
            </div>

            {/* Content */}
            {state === "loading" && <LoadingSkeleton />}

            {state === "error" && (
                <ErrorState message={error} onRetry={handleRefresh} />
            )}

            {state === "success" && data && (
                <div className="space-y-4">
                    {/* Main Balance Display - ALWAYS shows numeric USD from credit_balance */}
                    <div>
                        <p className="text-sm text-muted-foreground">
                            Balance (USD)
                        </p>
                        <p
                            className={cn(
                                "text-3xl font-bold",
                                healthStatus?.color
                            )}
                        >
                            {formatCurrency(data.creditBalanceUsd)}
                        </p>
                    </div>

                    {/* Usage Progress Bar */}
                    {data.totalUsd > 0 && (
                        <div>
                            <div className="mb-1.5 flex justify-between text-sm">
                                <span className="text-muted-foreground">Usage</span>
                                <span className="font-medium">
                                    {usagePercentage.toFixed(1)}%
                                </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all duration-500",
                                        usagePercentage >= 90
                                            ? "bg-red-500"
                                            : usagePercentage >= 70
                                                ? "bg-yellow-500"
                                                : "bg-green-500"
                                    )}
                                    style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Total Credits
                            </p>
                            <p className="text-sm font-semibold">
                                {formatCurrency(data.totalUsd)}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Used (USD)
                            </p>
                            <p className="text-sm font-semibold">
                                {formatCurrency(data.usedUsd)}
                            </p>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between border-t border-border pt-4">
                        <p className="text-xs text-muted-foreground">
                            Updated {formatRelativeTime(lastUpdated)}
                        </p>
                        <a
                            href="https://openrouter.ai/settings/credits"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                            <ExternalLink className="h-3 w-3" />
                            Add Credits
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}
