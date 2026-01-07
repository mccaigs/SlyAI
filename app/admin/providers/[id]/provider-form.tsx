"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Trash2, AlertTriangle, RefreshCw, Power, Download, CheckCircle2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Format date consistently for SSR safety (avoid locale mismatches)
function formatDate(isoString: string): string {
    const date = new Date(isoString);
    const day = date.getUTCDate().toString().padStart(2, '0');
    const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
    const year = date.getUTCFullYear();
    return `${day}/${month}/${year}`;
}

function formatDateTime(isoString: string): string {
    const date = new Date(isoString);
    const day = date.getUTCDate().toString().padStart(2, '0');
    const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
    const year = date.getUTCFullYear();
    const hours = date.getUTCHours().toString().padStart(2, '0');
    const minutes = date.getUTCMinutes().toString().padStart(2, '0');
    return `${day}/${month}/${year}, ${hours}:${minutes}`;
}

// Serialized provider data from server (dates as ISO strings for SSR safety)
interface SerializedProvider {
    id: string;
    slug: string;
    name: string;
    baseUrl: string | null;
    isEnabled: boolean;
    monthlyBudgetCents: number | null;
    currentSpendCents: number;
    isKilled: boolean;
    lastBudgetReset: string; // ISO string
    lastModelSync: string | null; // ISO string
    hasApiKey: boolean;
    apiKeyHint: string | null;
    defaultModelId: string | null;
    _count: {
        AiModel: number;
    };
}

interface BalanceData {
    totalCredits: number;
    totalUsage: number;
    remainingCredits: number;
}

interface AiModel {
    id: string;
    modelId: string;
    name: string;
    contextLength: number;
    supportsChat: boolean;
    supportsTools: boolean;
    supportsReasoning: boolean;
    supportsJson: boolean;
    supportsVision: boolean;
    supportsCode: boolean;
    inputPricePerM: string;
    outputPricePerM: string;
}

interface ProviderFormProps {
    provider: SerializedProvider;
}

export function ProviderForm({ provider }: ProviderFormProps) {
    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncResult, setSyncResult] = useState<{
        success: boolean;
        synced?: number;
        created?: number;
        updated?: number;
        error?: string;
    } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [balance, setBalance] = useState<BalanceData | null>(null);
    const [balanceError, setBalanceError] = useState<string | null>(null);
    const [loadingBalance, setLoadingBalance] = useState(false);
    const [models, setModels] = useState<AiModel[]>([]);
    const [selectedModelId, setSelectedModelId] = useState<string | null>(provider.defaultModelId || null);
    const [loadingModels, setLoadingModels] = useState(false);
    const [savingModel, setSavingModel] = useState(false);
    const [modelError, setModelError] = useState<string | null>(null);

    const [hasBudget, setHasBudget] = useState(provider.monthlyBudgetCents !== null);

    const [formData, setFormData] = useState({
        name: provider.name,
        baseUrl: provider.baseUrl || "",
        apiKey: "", // Empty by default - only update if user enters new key
        isEnabled: provider.isEnabled,
        monthlyBudgetCents: provider.monthlyBudgetCents,
        isKilled: provider.isKilled,
    });

    // Check if this provider supports model sync (currently only OpenRouter)
    const supportsModelSync = provider.slug.toLowerCase() === "openrouter";
    const supportsBalance = provider.slug.toLowerCase() === "openrouter";

    // Fetch balance on mount and after certain actions
    const fetchBalance = async () => {
        if (!supportsBalance || !provider.hasApiKey) return;

        setLoadingBalance(true);
        setBalanceError(null);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}/balance`);
            const data = await response.json();

            if (!response.ok) {
                setBalanceError(data.error || "Failed to fetch balance");
            } else {
                setBalance(data);
            }
        } catch (err) {
            setBalanceError("Network error");
        } finally {
            setLoadingBalance(false);
        }
    };

    // Fetch models for dropdown
    const fetchModels = async () => {
        if (!supportsModelSync) return;

        setLoadingModels(true);
        setModelError(null);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}/models`);
            const data = await response.json();

            if (!response.ok) {
                setModelError(data.error || "Failed to fetch models");
            } else {
                setModels(data.models || []);
                setSelectedModelId(data.defaultModelId || null);
            }
        } catch (err) {
            setModelError("Network error");
        } finally {
            setLoadingModels(false);
        }
    };

    // Handle model selection
    const handleModelChange = async (modelId: string) => {
        setSavingModel(true);
        setModelError(null);

        const previousModelId = selectedModelId;
        setSelectedModelId(modelId);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}/default-model`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ modelId }),
            });

            const data = await response.json();

            if (!response.ok) {
                setSelectedModelId(previousModelId);
                setModelError(data.error || "Failed to set default model");
            }
        } catch (err) {
            setSelectedModelId(previousModelId);
            setModelError("Network error");
        } finally {
            setSavingModel(false);
        }
    };

    // Fetch data on mount
    useEffect(() => {
        fetchBalance();
        fetchModels();
    }, []);

    const handleSyncModels = async () => {
        if (!provider.hasApiKey) {
            setSyncResult({ success: false, error: "Please configure an API key first" });
            return;
        }

        setSyncing(true);
        setSyncResult(null);

        try {
            const response = await fetch(`/api/admin/providers/${provider.id}/sync-models`, {
                method: "POST",
            });

            const data = await response.json();

            if (!response.ok) {
                setSyncResult({ success: false, error: data.error || "Failed to sync models" });
            } else {
                setSyncResult({
                    success: true,
                    synced: data.synced,
                    created: data.created,
                    updated: data.updated,
                });
                router.refresh();
                fetchBalance();
                fetchModels();
            }
        } catch (err) {
            setSyncResult({
                success: false,
                error: err instanceof Error ? err.message : "Network error"
            });
        } finally {
            setSyncing(false);
        }
    };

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
                    apiKey: formData.apiKey.trim() || null, // Only sent if user entered new key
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
                            <span translate="no" className="flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500">
                                <AlertTriangle className="h-3 w-3" />
                                <span translate="no">KILLED</span>
                            </span>
                        )}
                        <span
                            translate="no"
                            className={cn(
                                "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                                provider.isEnabled && !provider.isKilled
                                    ? "bg-green-500/10 text-green-500"
                                    : "bg-red-500/10 text-red-500"
                            )}
                        >
                            <Power className="h-3 w-3" />
                            <span translate="no">
                                {provider.isEnabled && !provider.isKilled ? "Enabled" : "Disabled"}
                            </span>
                        </span>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <p translate="no" className="text-sm text-muted-foreground">Slug</p>
                        <p translate="no" className="font-mono text-sm">{provider.slug}</p>
                    </div>
                    <div>
                        <p translate="no" className="text-sm text-muted-foreground">Last Budget Reset</p>
                        <p translate="no" className="text-sm">
                            {formatDate(provider.lastBudgetReset)}
                        </p>
                    </div>
                </div>

                {/* Spend Tracking */}
                {provider.monthlyBudgetCents && (
                    <div className="mt-4 pt-4 border-t border-border">
                        <div className="mb-2 flex justify-between text-sm">
                            <span translate="no" className="text-muted-foreground">Monthly Spend</span>
                            <span translate="no">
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
                            <span translate="no">Reset Spend Counter</span>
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
                        <span translate="no">{provider.isEnabled ? "Disable" : "Enable"}</span>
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
                        <span translate="no">{provider.isKilled ? "Remove Kill Switch" : "Activate Kill Switch"}</span>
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
                            <p translate="no" className="mt-1 text-xs text-muted-foreground">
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
                        <div className="sm:col-span-2">
                            <label translate="no" className="mb-1 block text-sm font-medium">
                                API Key
                                {provider.hasApiKey && (
                                    <span translate="no" className="ml-2 text-xs font-normal text-green-500">✓ Configured</span>
                                )}
                            </label>
                            {provider.apiKeyHint && (
                                <p translate="no" className="mb-2 text-xs text-muted-foreground font-mono">
                                    Current: {provider.apiKeyHint}
                                </p>
                            )}
                            <input
                                type="password"
                                value={formData.apiKey}
                                onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                                placeholder={provider.hasApiKey ? "Enter new key to replace" : "sk-... or your provider's API key"}
                                autoComplete="off"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p translate="no" className="mt-1 text-xs text-muted-foreground">
                                🔒 <span translate="no">{provider.hasApiKey ? "Leave empty to keep current key. Enter a new key to replace." : "Stored securely and never exposed to clients."}</span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Model Discovery (Only for supported providers) */}
                {supportsModelSync && (
                    <div className="rounded-xl border border-border bg-card p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 translate="no" className="text-lg font-semibold text-foreground">Model Discovery</h2>
                                <p translate="no" className="text-sm text-muted-foreground">
                                    {`Fetch and sync available models from ${provider.name}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleSyncModels}
                                disabled={syncing || !provider.hasApiKey}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all",
                                    "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                )}
                            >
                                <span className="relative h-4 w-4">
                                    <Loader2 className={cn("absolute h-4 w-4 animate-spin", syncing ? "opacity-100" : "opacity-0")} />
                                    <Download className={cn("absolute h-4 w-4", syncing ? "opacity-0" : "opacity-100")} />
                                </span>
                                <span translate="no">{syncing ? "Verifying..." : "Verify & Fetch Models"}</span>
                            </button>
                        </div>

                        {provider.lastModelSync && (
                            <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
                                <RefreshCw className="h-3 w-3" />
                                <span translate="no">{`Last synced: ${formatDateTime(provider.lastModelSync)}`}</span>
                                <span translate="no" className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-primary font-medium">
                                    {`${provider._count.AiModel} models in database`}
                                </span>
                            </div>
                        )}

                        {!provider.hasApiKey && (
                            <div className="rounded-lg bg-yellow-500/10 p-3 flex items-start gap-3">
                                <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5" />
                                <p translate="no" className="text-sm text-yellow-600">
                                    Please configure and save an API key first to enable model discovery.
                                </p>
                            </div>
                        )}

                        {syncResult && (
                            <div className={cn(
                                "mt-4 rounded-lg p-4",
                                syncResult.success ? "bg-green-500/10 border border-green-500/20" : "bg-red-500/10 border border-red-500/20"
                            )}>
                                <div className="flex items-start gap-3">
                                    {syncResult.success ? (
                                        <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
                                    ) : (
                                        <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" />
                                    )}
                                    <div className="flex-1">
                                        <h4 translate="no" className={cn(
                                            "text-sm font-semibold",
                                            syncResult.success ? "text-green-700" : "text-red-700"
                                        )}>
                                            <span translate="no">{syncResult.success ? "Sync Successful" : "Sync Failed"}</span>
                                        </h4>
                                        {syncResult.success ? (
                                            <div translate="no" className="mt-1 grid grid-cols-3 gap-4 text-xs text-green-600/80">
                                                <div translate="no">
                                                    <span className="font-bold">{syncResult.synced}</span> <span translate="no">total</span>
                                                </div>
                                                <div translate="no">
                                                    <span className="font-bold">{syncResult.created}</span> <span translate="no">new</span>
                                                </div>
                                                <div translate="no">
                                                    <span className="font-bold">{syncResult.updated}</span> <span translate="no">updated</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <p translate="no" className="mt-1 text-sm text-red-600/80">
                                                {syncResult.error}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* OpenRouter Balance Card */}
                {supportsBalance && (
                    <div className="rounded-xl border border-border bg-card p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 translate="no" className="text-lg font-semibold text-foreground">OpenRouter Balance</h2>
                                <p translate="no" className="text-sm text-muted-foreground">
                                    Account credit balance from OpenRouter
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={fetchBalance}
                                disabled={loadingBalance || !provider.hasApiKey}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-all",
                                    "border border-border hover:bg-muted disabled:opacity-50"
                                )}
                            >
                                <span className="relative h-4 w-4">
                                    <Loader2 className={cn("absolute h-4 w-4 animate-spin", loadingBalance ? "opacity-100" : "opacity-0")} />
                                    <RefreshCw className={cn("absolute h-4 w-4", loadingBalance ? "opacity-0" : "opacity-100")} />
                                </span>
                                <span translate="no">Refresh</span>
                            </button>
                        </div>

                        {balanceError && (
                            <div className="rounded-lg bg-red-500/10 p-3 flex items-start gap-3">
                                <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5" />
                                <p translate="no" className="text-sm text-red-600">
                                    {balanceError}
                                </p>
                            </div>
                        )}

                        {!balanceError && balance && (
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span translate="no" className="text-muted-foreground">Total credits</span>
                                    <span translate="no" className="font-medium">{balance.totalCredits.toFixed(2)} credits</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span translate="no" className="text-muted-foreground">Credits used</span>
                                    <span translate="no" className="font-medium">{balance.totalUsage.toFixed(2)} credits</span>
                                </div>
                                <div className="flex justify-between text-sm pt-2 border-t border-border">
                                    <span translate="no" className="text-muted-foreground font-medium">Remaining</span>
                                    <span translate="no" className="font-bold text-green-600">{balance.remainingCredits.toFixed(2)} credits</span>
                                </div>
                            </div>
                        )}

                        {!balance && !balanceError && !loadingBalance && (
                            <p translate="no" className="text-sm text-muted-foreground">
                                Click refresh to fetch balance
                            </p>
                        )}
                    </div>
                )}

                {/* Default Model Selection */}
                {supportsModelSync && (
                    <div className="rounded-xl border border-border bg-card p-6">
                        <div className="mb-4">
                            <h2 translate="no" className="text-lg font-semibold text-foreground">Default OpenRouter Model</h2>
                            <p translate="no" className="text-sm text-muted-foreground">
                                Select the default model for this provider
                            </p>
                        </div>

                        {modelError && (
                            <div className="rounded-lg bg-red-500/10 p-3 flex items-start gap-3 mb-4">
                                <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5" />
                                <p translate="no" className="text-sm text-red-600">
                                    {modelError}
                                </p>
                            </div>
                        )}

                        {loadingModels ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span translate="no">Loading models...</span>
                            </div>
                        ) : models.length === 0 ? (
                            <p translate="no" className="text-sm text-muted-foreground">
                                Enable models in the AI Models page first.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                <label translate="no" htmlFor="defaultModel" className="block text-sm font-medium mb-2">
                                    Select Model
                                </label>
                                <div className="relative">
                                    <select
                                        id="defaultModel"
                                        value={selectedModelId || ""}
                                        onChange={(e) => e.target.value && handleModelChange(e.target.value)}
                                        disabled={savingModel}
                                        className={cn(
                                            "w-full appearance-none rounded-lg border border-border bg-background px-3 py-2 pr-10 text-sm",
                                            "focus:outline-none focus:ring-2 focus:ring-primary",
                                            "disabled:opacity-50 disabled:cursor-not-allowed"
                                        )}
                                    >
                                        <option value="">No default model</option>
                                        {models.map((model) => (
                                            <option key={model.id} value={model.id}>
                                                {model.name} ({(model.contextLength / 1024).toFixed(0)}k)
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                                </div>
                                {savingModel && (
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                        <span translate="no">Saving...</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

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
                            <label translate="no" htmlFor="hasBudget" className="text-sm font-medium">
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
                                <p translate="no" className="mt-1 text-xs text-muted-foreground">
                                    <span translate="no">{formData.monthlyBudgetCents
                                        ? `= $${(formData.monthlyBudgetCents / 100).toFixed(2)}/month`
                                        : "Enter amount in cents (e.g., 10000 = $100)"}</span>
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
                        <span translate="no">Delete Provider</span>
                    </button>

                    <div className="flex gap-4">
                        <button
                            type="button"
                            onClick={() => router.back()}
                            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                        >
                            <span translate="no">Cancel</span>
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        >
                            <span className="relative h-4 w-4">
                                <Loader2 className={cn("absolute h-4 w-4 animate-spin", saving ? "opacity-100" : "opacity-0")} />
                                <Save className={cn("absolute h-4 w-4", saving ? "opacity-0" : "opacity-100")} />
                            </span>
                            <span translate="no">{saving ? "Saving..." : "Save Changes"}</span>
                        </button>
                    </div>
                </div>
            </form>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
                        <h3 translate="no" className="text-lg font-semibold">Delete Provider</h3>
                        <p translate="no" className="mt-2 text-sm text-muted-foreground">
                            <span translate="no">{`Are you sure you want to delete `}<strong>{provider.name}</strong>{`? This action cannot be undone.`}</span>
                        </p>
                        <div className="mt-6 flex justify-end gap-4">
                            <button
                                type="button"
                                onClick={() => setShowDeleteConfirm(false)}
                                className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                            >
                                <span translate="no">Cancel</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
                            >
                                <span className="relative h-4 w-4">
                                    <Loader2 className={cn("absolute h-4 w-4 animate-spin", deleting ? "opacity-100" : "opacity-0")} />
                                    <Trash2 className={cn("absolute h-4 w-4", deleting ? "opacity-0" : "opacity-100")} />
                                </span>
                                <span translate="no">{deleting ? "Deleting..." : "Delete"}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
