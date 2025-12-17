"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Trash2, AlertTriangle, RefreshCw, Power } from "lucide-react";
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
    lastBudgetReset: Date;
}

interface ProviderFormProps {
    provider: ApiProvider;
}

export function ProviderForm({ provider }: ProviderFormProps) {
    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const [hasBudget, setHasBudget] = useState(provider.monthlyBudgetCents !== null);

    const [formData, setFormData] = useState({
        name: provider.name,
        baseUrl: provider.baseUrl || "",
        isEnabled: provider.isEnabled,
        monthlyBudgetCents: provider.monthlyBudgetCents,
        isKilled: provider.isKilled,
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formData.name.trim(),
                    baseUrl: formData.baseUrl.trim() || null,
                    isEnabled: formData.isEnabled,
                    monthlyBudgetCents: hasBudget ? formData.monthlyBudgetCents : null,
                    isKilled: formData.isKilled,
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to update provider");
            }

            router.push("/admin/providers");
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to delete provider");
            }

            router.push("/admin/providers");
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
            setDeleting(false);
        }
    };

    const handleAction = async (action: string) => {
        try {
            const response = await fetch(`/api/admin/providers/${provider.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || `Failed to perform ${action}`);
            }

            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
        }
    };

    const spendPercentage = provider.monthlyBudgetCents
        ? (provider.currentSpendCents / provider.monthlyBudgetCents) * 100
        : 0;

    return (
        <div className="max-w-2xl space-y-6">
            {error && (
                <div className="rounded-lg bg-red-500/10 p-4 text-sm text-red-500">
                    {error}
                </div>
            )}

            {/* Current Status Card */}
            <div className={cn(
                "rounded-xl border p-6",
                provider.isKilled ? "border-red-500 bg-red-500/5" : "border-border bg-card"
            )}>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">Current Status</h2>
                    <div className="flex items-center gap-2">
                        {provider.isKilled && (
                            <span className="flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500">
                                <AlertTriangle className="h-3 w-3" />
                                KILLED
                            </span>
                        )}
                        <span className={cn(
                            "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                            provider.isEnabled && !provider.isKilled
                                ? "bg-green-500/10 text-green-500"
                                : "bg-muted text-muted-foreground"
                        )}>
                            <Power className="h-3 w-3" />
                            {provider.isEnabled ? "Enabled" : "Disabled"}
                        </span>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <p className="text-sm text-muted-foreground">Slug</p>
                        <p className="font-mono text-sm">{provider.slug}</p>
                    </div>
                    <div>
                        <p className="text-sm text-muted-foreground">Last Budget Reset</p>
                        <p className="text-sm">{new Date(provider.lastBudgetReset).toLocaleDateString("en-GB")}</p>
                    </div>
                </div>

                {/* Spend Tracking */}
                {provider.monthlyBudgetCents && (
                    <div className="mt-4 pt-4 border-t border-border">
                        <div className="mb-2 flex justify-between text-sm">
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
                        <button
                            type="button"
                            onClick={() => handleAction("resetSpend")}
                            className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                            <RefreshCw className="h-3 w-3" />
                            Reset Spend Counter
                        </button>
                    </div>
                )}

                {/* Quick Actions */}
                <div className="mt-4 pt-4 border-t border-border flex gap-2">
                    <button
                        type="button"
                        onClick={() => handleAction("toggle")}
                        className={cn(
                            "flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                            provider.isEnabled
                                ? "bg-muted hover:bg-muted/80 text-foreground"
                                : "bg-green-500/10 hover:bg-green-500/20 text-green-500"
                        )}
                    >
                        <Power className="h-3 w-3" />
                        {provider.isEnabled ? "Disable" : "Enable"}
                    </button>
                    <button
                        type="button"
                        onClick={() => handleAction("toggleKill")}
                        className={cn(
                            "flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                            provider.isKilled
                                ? "bg-green-500/10 hover:bg-green-500/20 text-green-500"
                                : "bg-red-500/10 hover:bg-red-500/20 text-red-500"
                        )}
                    >
                        <AlertTriangle className="h-3 w-3" />
                        {provider.isKilled ? "Remove Kill Switch" : "Activate Kill Switch"}
                    </button>
                </div>
            </div>

            {/* Edit Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Info */}
                <div className="rounded-xl border border-border bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold">Provider Details</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-medium">Slug</label>
                            <input
                                type="text"
                                value={provider.slug}
                                disabled
                                className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">
                                Slug cannot be changed after creation
                            </p>
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium">Display Name</label>
                            <input
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="mb-1 block text-sm font-medium">Base URL</label>
                            <input
                                type="url"
                                value={formData.baseUrl}
                                onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                                placeholder="https://api.openai.com/v1"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        </div>
                    </div>
                </div>

                {/* Budget Controls */}
                <div className="rounded-xl border border-border bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold">Cost Controls</h2>
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="hasBudget"
                                checked={hasBudget}
                                onChange={(e) => {
                                    setHasBudget(e.target.checked);
                                    if (!e.target.checked) {
                                        setFormData({ ...formData, monthlyBudgetCents: null });
                                    }
                                }}
                                className="h-4 w-4 rounded border-border"
                            />
                            <label htmlFor="hasBudget" className="text-sm font-medium">
                                Set monthly budget limit
                            </label>
                        </div>
                        {hasBudget && (
                            <div>
                                <label className="mb-1 block text-sm font-medium">Monthly Budget (USD cents)</label>
                                <input
                                    type="number"
                                    value={formData.monthlyBudgetCents ?? ""}
                                    onChange={(e) => setFormData({ ...formData, monthlyBudgetCents: e.target.value ? parseInt(e.target.value) : null })}
                                    placeholder="e.g., 10000 ($100)"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {formData.monthlyBudgetCents
                                        ? `= $${(formData.monthlyBudgetCents / 100).toFixed(2)}/month`
                                        : "Enter amount in cents (e.g., 10000 = $100)"}
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="flex items-center gap-2 rounded-lg border border-red-500/50 px-4 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10"
                    >
                        <Trash2 className="h-4 w-4" />
                        Delete Provider
                    </button>

                    <div className="flex gap-4">
                        <button
                            type="button"
                            onClick={() => router.back()}
                            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            {saving ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                </div>
            </form>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
                        <h3 className="text-lg font-semibold">Delete Provider</h3>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Are you sure you want to delete <strong>{provider.name}</strong>? This action cannot be undone.
                        </p>
                        <div className="mt-6 flex justify-end gap-4">
                            <button
                                type="button"
                                onClick={() => setShowDeleteConfirm(false)}
                                className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
                            >
                                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                {deleting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
