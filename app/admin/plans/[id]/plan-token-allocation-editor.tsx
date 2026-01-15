"use client";

import { useState, useEffect } from "react";
import { Save, Loader2, AlertCircle, Check, Info, Coins } from "lucide-react";
import { cn } from "@/lib/utils";

interface TokenAllocation {
    mode: "total_pool" | "per_model";
    totalMonthlyTokens: number | null;
    totalDailyTokens: number | null;
    tokenRefillDay: number;
}

interface PlanTokenAllocationEditorProps {
    planId: string;
}

export function PlanTokenAllocationEditor({ planId }: PlanTokenAllocationEditorProps) {
    const [allocation, setAllocation] = useState<TokenAllocation>({
        mode: "total_pool",
        totalMonthlyTokens: null,
        totalDailyTokens: null,
        tokenRefillDay: 1,
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Load existing allocation settings
    useEffect(() => {
        async function fetchAllocation() {
            try {
                const response = await fetch(`/api/admin/plans/${planId}/token-allocation`);
                if (!response.ok) throw new Error("Failed to load token allocation");

                const data = await response.json();
                if (data.allocation) {
                    setAllocation(data.allocation);
                }
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            } catch (_err) {
                setError("Failed to load token allocation settings");
            } finally {
                setLoading(false);
            }
        }

        fetchAllocation();
    }, [planId]);

    const handleSave = async () => {
        setSaving(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/plans/${planId}/token-allocation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(allocation),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to save");
            }

            setSuccess("Token allocation updated");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to save");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div>
            {/* Section Header */}
            <div className="px-6 py-5 border-b border-border/40 bg-muted/20">
                <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/60">
                        <Coins className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">Token Allocation</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Configure how AI tokens are allocated and limited for this plan
                        </p>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
                {/* Alerts */}
                {error && (
                    <div className="flex items-center gap-2.5 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-500 border border-red-500/20">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
                {success && (
                    <div className="flex items-center gap-2.5 rounded-lg bg-green-500/10 px-4 py-3 text-sm text-green-500 border border-green-500/20">
                        <Check className="h-4 w-4 shrink-0" />
                        <span>{success}</span>
                    </div>
                )}

                {/* Allocation Mode Selection */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                        Allocation Mode
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-2">
                        {/* Total Pool Mode */}
                        <label
                            className={cn(
                                "flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all",
                                allocation.mode === "total_pool"
                                    ? "border-primary/40 bg-primary/[0.03] ring-1 ring-primary/20"
                                    : "border-border/60 bg-card hover:bg-muted/30"
                            )}
                        >
                            <input
                                type="radio"
                                name="mode"
                                value="total_pool"
                                checked={allocation.mode === "total_pool"}
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                onChange={(e) => setAllocation({ ...allocation, mode: e.target.value as any })}
                                className="mt-1 h-4 w-4 accent-primary"
                            />
                            <div className="flex-1 min-w-0">
                                <div className="font-medium flex items-center gap-2">
                                    <span className="text-base">🏊</span>
                                    Total Monthly Token Pool
                                </div>
                                <div className="text-sm text-muted-foreground mt-1">
                                    All models draw from a shared monthly token budget. Simple to understand and manage.
                                </div>
                            </div>
                        </label>

                        {/* Per-Model Mode */}
                        <label
                            className={cn(
                                "flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all",
                                allocation.mode === "per_model"
                                    ? "border-primary/40 bg-primary/[0.03] ring-1 ring-primary/20"
                                    : "border-border/60 bg-card hover:bg-muted/30"
                            )}
                        >
                            <input
                                type="radio"
                                name="mode"
                                value="per_model"
                                checked={allocation.mode === "per_model"}
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                onChange={(e) => setAllocation({ ...allocation, mode: e.target.value as any })}
                                className="mt-1 h-4 w-4 accent-primary"
                            />
                            <div className="flex-1 min-w-0">
                                <div className="font-medium flex items-center gap-2">
                                    <span className="text-base">🎯</span>
                                    Per-Model Token Caps
                                </div>
                                <div className="text-sm text-muted-foreground mt-1">
                                    Each model has individual monthly/daily limits. Configure in &quot;AI Models&quot; section below.
                                </div>
                            </div>
                        </label>
                    </div>
                </div>

                {/* Total Pool Settings (only if mode = total_pool) */}
                {allocation.mode === "total_pool" && (
                    <div className="space-y-4 pt-2">
                        <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                            Pool Configuration
                        </h3>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {/* Monthly Tokens */}
                            <div>
                                <label className="mb-1.5 block text-sm font-medium">
                                    Total Monthly Tokens
                                </label>
                                <input
                                    type="number"
                                    value={allocation.totalMonthlyTokens ?? ""}
                                    onChange={(e) =>
                                        setAllocation({
                                            ...allocation,
                                            totalMonthlyTokens: e.target.value ? parseInt(e.target.value) : null,
                                        })
                                    }
                                    placeholder="e.g., 1000000"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                />
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    {allocation.totalMonthlyTokens
                                        ? `≈ ${(allocation.totalMonthlyTokens / 1_000_000).toFixed(2)}M tokens`
                                        : "Leave empty for unlimited"}
                                </p>
                            </div>

                            {/* Daily Tokens (optional) */}
                            <div>
                                <label className="mb-1.5 block text-sm font-medium">
                                    Daily Token Cap <span className="text-muted-foreground font-normal">(Optional)</span>
                                </label>
                                <input
                                    type="number"
                                    value={allocation.totalDailyTokens ?? ""}
                                    onChange={(e) =>
                                        setAllocation({
                                            ...allocation,
                                            totalDailyTokens: e.target.value ? parseInt(e.target.value) : null,
                                        })
                                    }
                                    placeholder="e.g., 50000"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                />
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    Prevents daily abuse. Leave empty for no daily cap.
                                </p>
                            </div>

                            {/* Refill Day */}
                            <div>
                                <label className="mb-1.5 block text-sm font-medium">
                                    Token Refill Day
                                </label>
                                <select
                                    value={allocation.tokenRefillDay}
                                    onChange={(e) =>
                                        setAllocation({
                                            ...allocation,
                                            tokenRefillDay: parseInt(e.target.value),
                                        })
                                    }
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                >
                                    {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                                        <option key={day} value={day}>
                                            Day {day} of each month
                                        </option>
                                    ))}
                                </select>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    When monthly tokens reset
                                </p>
                            </div>
                        </div>

                        {/* Usage Estimate */}
                        {allocation.totalMonthlyTokens && (
                            <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-4 text-sm">
                                <div className="flex items-start gap-2.5">
                                    <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                                    <div className="text-blue-600 dark:text-blue-400">
                                        <strong>Estimated Usage:</strong> At average usage, this allows approximately{" "}
                                        {Math.floor(allocation.totalMonthlyTokens / 1000).toLocaleString()} chat messages per month
                                        (assuming ~1,000 tokens per message).
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Per-Model Mode Info */}
                {allocation.mode === "per_model" && (
                    <div className="rounded-lg bg-muted/40 border border-border/40 p-4 text-sm text-muted-foreground">
                        <p className="flex items-start gap-2">
                            <Info className="h-4 w-4 mt-0.5 shrink-0" />
                            <span>
                                Per-model token limits are configured in the <strong>&quot;AI Models&quot;</strong> section below.
                                Use the &quot;Monthly Token Limit&quot; and &quot;Daily Token Limit&quot; fields for each model.
                            </span>
                        </p>
                    </div>
                )}

                {/* Save Button */}
                <div className="flex justify-end pt-4 border-t border-border/40">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                    >
                        {saving ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4" />
                                Save Token Allocation
                            </>
                        )}
                    </button>
                </div>

                {/* Help */}
                <div className="rounded-lg bg-muted/30 border border-border/40 p-4 text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Total Pool:</strong> Simple and user-friendly. All AI features share one monthly allowance.</p>
                    <p>• <strong>Per-Model:</strong> Granular control. Useful for plans with different model tiers.</p>
                    <p>• Users exceeding limits will receive a clear error message prompting an upgrade.</p>
                </div>
            </div>
        </div>
    );
}
